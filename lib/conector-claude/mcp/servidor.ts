import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { temPermissao, type ConectorSession } from "@/lib/api-db/with-conector-permission";
import { comTokenDaConexao } from "@/lib/conector-claude/legacy-token";
import { anotarCaso } from "./anotacao";
import { abrirCaso, erroDaApi, prepararCaso } from "./caso";
import { montarAgenda } from "./agenda";
import { abrirCasos, MAX_CASOS_LOTE, MIN_CASOS_LOTE, prepararCasos } from "./lote";
import { buscarCasos } from "./busca";
import { editarCaso, prepararEdicao } from "./edicao";
import { consultarCaso, SECOES_CONSULTA } from "./consulta";
import {
  filtrarPorBusca,
  listarCategorias,
  listarImportancias,
  listarModulos,
  listarOrigens,
  listarPessoas,
  listarProdutos,
  listarProjetos,
  listarStatus,
  listarVersoes,
  TIPOS_OPCAO,
  type Opcao,
} from "./catalogos";

const MAX_OPCOES = 15;

const texto = (t: string, isError = false) => ({
  content: [{ type: "text" as const, text: t }],
  ...(isError ? { isError: true } : {}),
});

const semPermissao = (acao: string) =>
  texto(`Seu perfil no Softflow não permite ${acao}.`, true);

const idSchema = z.union([z.string(), z.number()]).transform((v) => String(v).trim());

const INSTRUCOES = [
  "Conector do Softflow, o sistema de casos da Softcom. Use o vocabulário do produto: caso (nunca ticket), produto, versão, projeto, dev atribuído.",
  "Para abrir um caso: 1) descubra os IDs pelo nome com softflow_buscar_opcoes; 2) chame softflow_preparar_caso; 3) mostre a prévia à pessoa e pergunte se pode abrir; 4) só com a confirmação, chame softflow_abrir_caso com o código da prévia.",
  "Nunca abra um caso sem a pessoa confirmar a prévia. Se houver dois resultados com o mesmo nome, pergunte qual é.",
  "Para planejar uma funcionalidade ou escrever o texto de um caso, use a skill xp-planejar do catálogo do Brainiac: se as ferramentas do Brainiac estiverem na conversa, leia-a com brainiac_skills_list (vault \"engenharia\", busca \"xp-planejar\") e brainiac_skill_read antes de começar, e siga o passo 7 dela para abrir o caso. Se o Brainiac não estiver conectado, avise a pessoa uma vez que o planejamento fica sem o contexto dos produtos e que ela pode conectá-lo (o endereço está no Softflow, menu do usuário → Assistentes de IA). Abrir um caso já planejado não depende do Brainiac.",
  "Para implementar, testar ou revisar um caso, chame softflow_consultar_caso com o número antes de começar: ela traz descrição, anotações, clientes, relações e anexos.",
  "Funcionalidade dividida em vários casos: use softflow_preparar_casos com um caso pai (novo ou existente) e as partes na ordem de execução; mostre a prévia do lote inteiro e só abra com o ok.",
  "Para editar um caso ou report: 1) leia-o com softflow_consultar_caso; 2) chame softflow_preparar_edicao só com os campos que mudam; 3) mostre a prévia (de → para) e pergunte se pode gravar; 4) só com a confirmação, chame softflow_editar_caso. Descrição e informações adicionais substituem o texto inteiro: parta do texto atual.",
  "Para registrar uma anotação, use softflow_anotar_caso quando a pessoa pedir. Se o texto for seu, mostre antes de gravar. Para editar e anotar juntos, mande a anotação em softflow_preparar_edicao.",
  "Para pesquisar casos pelo conteúdo, combine o Brainiac (notas de caso e especificações) com softflow_buscar_casos e confirme os candidatos com softflow_consultar_caso.",
  "Para \"o que eu tenho para fazer hoje\", use softflow_agenda.",
].join("\n");

const DATA_SCHEMA = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use AAAA-MM-DD")
  .optional();

/** Servidor MCP de uma requisição, com as ferramentas fechadas sobre a conexão da pessoa. */
export function criarServidorMcp(session: ConectorSession): McpServer {
  const server = new McpServer(
    { name: "softflow", title: "Softflow", version: "1.0.0" },
    { instructions: INSTRUCOES },
  );
  const { appUser, permissions } = session;
  const podeAbrir = temPermissao(permissions, "create-case");
  const podeEditar = temPermissao(permissions, "edit-case");

  server.registerTool(
    "softflow_eu",
    {
      title: "Quem sou eu no Softflow",
      description:
        "Mostra a pessoa conectada (nome, registro, setor), se ela pode abrir e editar casos e os projetos do setor dela, para sugerir o projeto padrão.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const projetos = await comTokenDaConexao(session.conexao, (auth) =>
          listarProjetos(auth, appUser.legacyUserId, { setor: appUser.setor }),
        );
        return texto(
          [
            `Pessoa: ${appUser.nome} (registro ${appUser.legacyUserId}), setor ${appUser.setor}.`,
            `Pode abrir casos: ${podeAbrir ? "sim" : "não (só consulta)"}.`,
            `Pode editar casos: ${podeEditar ? "sim" : "não"}.`,
            "Contexto dos produtos: conecte também o Brainiac e use a skill xp-planejar do catálogo dele.",
            "",
            `Projetos do setor ${appUser.setor}:`,
            ...(projetos.length
              ? projetos.slice(0, MAX_OPCOES).map((p) => `- ${p.nome} (${p.id})${p.detalhe ? `, ${p.detalhe}` : ""}`)
              : ["- nenhum"]),
          ].join("\n"),
        );
      } catch (error) {
        return texto(`Não foi possível consultar seus dados: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_buscar_opcoes",
    {
      title: "Buscar opções do Softflow",
      description:
        "Busca até 15 opções (id e nome) de um catálogo usado na abertura e na edição de caso: produto, versao, modulo, projeto, pessoa, categoria, importancia, origem, status (do caso) ou status_analise (do report); os dois status servem para softflow_buscar_casos e softflow_preparar_edicao. Versão e módulo exigem produto_id.",
      inputSchema: {
        tipo: z.enum(TIPOS_OPCAO).describe("Catálogo a consultar"),
        busca: z.string().optional().describe("Parte do nome (sem acento, sem caixa)"),
        produto_id: idSchema.optional().describe("Obrigatório em versao e modulo; em projeto, filtra pelo setor do produto"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ tipo, busca, produto_id }) => {
      if ((tipo === "versao" || tipo === "modulo") && !produto_id) {
        return texto(`Informe produto_id para buscar ${tipo}.`, true);
      }
      try {
        const opcoes: Opcao[] = await comTokenDaConexao(session.conexao, async (auth) => {
          switch (tipo) {
            case "produto":
              return filtrarPorBusca(await listarProdutos(auth), busca);
            case "versao":
              return filtrarPorBusca(await listarVersoes(auth, produto_id!), busca);
            case "modulo":
              return filtrarPorBusca(await listarModulos(auth, produto_id!), busca);
            case "projeto": {
              const setor = produto_id
                ? (await listarProdutos(auth)).find((p) => p.id === produto_id)?.setor
                : undefined;
              return filtrarPorBusca(
                await listarProjetos(auth, appUser.legacyUserId, { setor }),
                busca,
              );
            }
            case "pessoa":
              return filtrarPorBusca(await listarPessoas(auth), busca);
            case "categoria":
              return filtrarPorBusca(await listarCategorias(auth), busca);
            case "importancia":
              return filtrarPorBusca(await listarImportancias(auth), busca);
            case "origem":
              return filtrarPorBusca(await listarOrigens(auth), busca);
            case "status":
              return filtrarPorBusca(await listarStatus(auth), busca);
            case "status_analise":
              return filtrarPorBusca(await listarStatus(auth, "REPORT"), busca);
          }
        });
        if (!opcoes.length) {
          return texto(`Nenhuma opção de ${tipo}${busca ? ` com "${busca}"` : ""}.`);
        }
        const mostradas = opcoes.slice(0, MAX_OPCOES);
        const linhas = mostradas.map(
          (o) => `- ${o.nome} (${o.id})${o.detalhe ? `, ${o.detalhe}` : ""}`,
        );
        if (opcoes.length > MAX_OPCOES) {
          linhas.push(`(mais ${opcoes.length - MAX_OPCOES}; refine a busca)`);
        }
        return texto(`Opções de ${tipo}:\n${linhas.join("\n")}`);
      } catch (error) {
        return texto(`Não foi possível buscar ${tipo}: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_preparar_caso",
    {
      title: "Preparar prévia de caso",
      description:
        "Resolve e valida os campos de um caso novo, aplica os padrões da tela (importância 3, categoria 4, origem 4, relator = a pessoa conectada) e devolve a prévia com um código. Não cria nada. Mostre a prévia à pessoa antes de abrir.",
      inputSchema: {
        produto_id: idSchema.describe("ID do produto"),
        versao: idSchema.describe("Versão: id (sequência) de softflow_buscar_opcoes ou o texto exato"),
        projeto_id: idSchema.describe("ID do projeto"),
        dev_id: idSchema.describe("ID da pessoa dev atribuída"),
        resumo: z.string().describe("Resumo (título) do caso"),
        descricao: z.string().describe("Descrição completa do caso"),
        importancia: idSchema.optional().describe("Nível de importância (padrão 3)"),
        categoria_id: idSchema.optional().describe("ID da categoria (padrão 4)"),
        origem_id: idSchema.optional().describe("ID da origem (padrão 4)"),
        relator_id: idSchema.optional().describe("ID do relator (padrão: a pessoa conectada)"),
        modulo: z.string().optional().describe("Nome do módulo do produto"),
        qa_id: idSchema.optional().describe("ID da pessoa de QA"),
        informacoes_adicionais: z.string().optional(),
        nao_planejado: z.boolean().optional().describe("Caso não planejado (padrão false); só ele gera DM no Discord"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      if (!podeAbrir) return semPermissao("abrir casos");
      try {
        const { texto: t } = await prepararCaso(session, input);
        return texto(t);
      } catch (error) {
        return texto(`Não foi possível preparar a prévia: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_abrir_caso",
    {
      title: "Abrir caso no Softflow",
      description:
        "Cria o caso exatamente como na prévia, pelo código devolvido por softflow_preparar_caso. Só chame depois de a pessoa confirmar a prévia no chat. Repetir o mesmo código devolve o mesmo caso, sem criar outro.",
      inputSchema: {
        codigo_previa: z.string().describe("Código da prévia (pv_...)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ codigo_previa }) => {
      if (!podeAbrir) return semPermissao("abrir casos");
      try {
        return texto(await abrirCaso(session, codigo_previa));
      } catch (error) {
        return texto(`Não foi possível abrir o caso: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_preparar_casos",
    {
      title: "Preparar prévia de vários casos (lote)",
      description:
        "Para uma funcionalidade dividida em vários casos: resolve de 2 a 15 casos (as partes, na ordem de execução) e o caso pai (um existente pelo número ou um novo aberto junto) e devolve uma prévia única com um código. Cada parte vira o caso \"<titulo_base> — PARTE n/N — <titulo>\" (zero à esquerda com 10 ou mais) e é aberta como filha do pai. Os campos de `comum` valem para todos (mesmos padrões de softflow_preparar_caso); os opcionais de cada parte sobrepõem só nela. Uma pendência em qualquer parte bloqueia o lote. Não cria nada: mostre a prévia à pessoa antes de abrir.",
      inputSchema: {
        pai: z
          .object({
            registro: idSchema.optional().describe("Número de um caso que já existe"),
            novo: z
              .object({
                resumo: z.string().optional().describe("Título do pai (padrão: titulo_base)"),
                descricao: z.string().describe("Descrição do pai; a lista das partes é acrescentada no fim"),
                informacoes_adicionais: z.string().optional(),
              })
              .optional()
              .describe("Abre um caso pai novo junto, antes das partes"),
          })
          .describe("Informe só um: registro ou novo"),
        comum: z.object({
          produto_id: idSchema.describe("ID do produto"),
          versao: idSchema.describe("Versão: id (sequência) de softflow_buscar_opcoes ou o texto exato"),
          projeto_id: idSchema.describe("ID do projeto"),
          dev_id: idSchema.describe("ID da pessoa dev atribuída"),
          qa_id: idSchema.optional(),
          modulo: z.string().optional(),
          importancia: idSchema.optional().describe("Padrão 3"),
          categoria_id: idSchema.optional().describe("Padrão 4"),
          origem_id: idSchema.optional().describe("Padrão 4"),
          relator_id: idSchema.optional().describe("Padrão: a pessoa conectada"),
          nao_planejado: z.boolean().optional().describe("Padrão false; só não planejado gera DM no Discord"),
        }),
        titulo_base: z.string().describe("Início do título comum às partes (ex.: Vendas 360 — Status ErroDeSincronização)"),
        casos: z
          .array(
            z.object({
              titulo: z.string().describe("Final do título desta parte"),
              descricao: z.string(),
              informacoes_adicionais: z.string().optional(),
              dev_id: idSchema.optional(),
              qa_id: idSchema.optional(),
              modulo: z.string().optional(),
              importancia: idSchema.optional(),
              nao_planejado: z.boolean().optional(),
            }),
          )
          .min(MIN_CASOS_LOTE)
          .max(MAX_CASOS_LOTE)
          .describe("As partes, na ordem de execução"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      if (!podeAbrir) return semPermissao("abrir casos");
      try {
        return texto(await prepararCasos(session, input));
      } catch (error) {
        return texto(`Não foi possível preparar a prévia do lote: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_abrir_casos",
    {
      title: "Abrir lote de casos no Softflow",
      description:
        "Abre o lote exatamente como na prévia de softflow_preparar_casos: o pai (se novo), as partes na ordem e as relações \"É FILHO DE\"/\"É PAI DE\". Só chame depois de a pessoa confirmar a prévia. Se parar no meio, a resposta diz o que já foi aberto; chamar de novo com o mesmo código continua de onde parou, e depois de completo devolve o mesmo resultado sem criar nada.",
      inputSchema: {
        codigo_previa: z.string().describe("Código da prévia do lote (pl_...)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ codigo_previa }) => {
      if (!podeAbrir) return semPermissao("abrir casos");
      try {
        const r = await abrirCasos(session, codigo_previa);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível abrir o lote: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_preparar_edicao",
    {
      title: "Preparar prévia de edição",
      description:
        "Resolve e valida a edição de um caso ou report que já existe e devolve a prévia \"de → para\" com um código. Não altera nada. Mande só os campos que mudam: campo ausente fica como está. descricao e informacoes_adicionais substituem o texto inteiro, então parta do texto atual (softflow_consultar_caso). Em report, versão, status, status_analise e dev seguem as regras da tela: o que muda junto sai na prévia com [automático]. Produto, flags, clientes, relações, anexos, data limite e report duplicado se editam na tela. Mostre a prévia à pessoa antes de gravar.",
      inputSchema: {
        registro: idSchema.describe("Número do caso"),
        resumo: z.string().optional().describe("Resumo (título) novo"),
        descricao: z.string().optional().describe("Descrição completa nova, o texto inteiro"),
        informacoes_adicionais: z.string().optional().describe("Texto inteiro; vazio limpa"),
        projeto_id: idSchema.optional().describe("ID do projeto (sprint)"),
        versao: idSchema.optional().describe("Versão do produto do caso: id (sequência) de softflow_buscar_opcoes ou o texto exato"),
        modulo: z.string().optional().describe("Nome do módulo do produto do caso; vazio limpa"),
        importancia: idSchema.optional().describe("Nível de importância"),
        categoria_id: idSchema.optional().describe("ID da categoria"),
        origem_id: idSchema.optional().describe("ID da origem"),
        nao_planejado: z.boolean().optional().describe("Caso não planejado"),
        dev_id: idSchema.optional().describe("ID da pessoa dev atribuída"),
        qa_id: idSchema.optional().describe("ID da pessoa de QA; \"0\" tira o QA"),
        relator_id: idSchema.optional().describe("ID do relator"),
        status: idSchema.optional().describe("Status do caso por nome (ex.: SUSPENSO) ou id"),
        status_analise: idSchema.optional().describe("Só em report: status da análise por nome ou id (softflow_buscar_opcoes, tipo status_analise)"),
        anotacao: z.string().optional().describe("Anotação a gravar junto com a edição, se a pessoa quiser explicar o motivo"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      if (!podeEditar) return semPermissao("editar casos");
      try {
        const r = await prepararEdicao(session, input);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível preparar a edição: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_editar_caso",
    {
      title: "Gravar edição de caso",
      description:
        "Grava a edição exatamente como na prévia de softflow_preparar_edicao, e a anotação, se houver. Só chame depois de a pessoa confirmar a prévia no chat. É recusada se um dos campos mudou no Softflow depois da prévia. Repetir o mesmo código não grava de novo; se só a anotação falhou, tenta só a anotação.",
      inputSchema: {
        codigo_previa: z.string().describe("Código da prévia de edição (pe_...)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ codigo_previa }) => {
      if (!podeEditar) return semPermissao("editar casos");
      try {
        const r = await editarCaso(session, codigo_previa);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível gravar a edição: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_anotar_caso",
    {
      title: "Anotar em caso",
      description:
        "Grava uma anotação num caso ou report, em nome da pessoa conectada, direto (sem prévia). Só use quando a pessoa pedir; se o texto for seu, mostre a ela antes. Editar e excluir anotação ficam na tela.",
      inputSchema: {
        registro: idSchema.describe("Número do caso"),
        texto: z.string().describe("Texto da anotação"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ registro, texto: anotacao }) => {
      if (!temPermissao(permissions, "list-case")) return semPermissao("anotar em casos");
      try {
        const r = await anotarCaso(session, registro, anotacao);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível anotar: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_consultar_caso",
    {
      title: "Consultar caso",
      description:
        "Caso completo pelo número, para implementar, testar ou revisar: produto, versão, projeto, status, dev, QA e link, e em seções Markdown a descrição (com passos, informações adicionais e história), as anotações (30 mais recentes), os clientes, as relações e os anexos com link de download que vence em 5 minutos. Use `secoes` para pedir só parte quando o caso for grande.",
      inputSchema: {
        registro: idSchema.describe("Número do caso"),
        secoes: z
          .array(z.enum(SECOES_CONSULTA))
          .optional()
          .describe(
            "Seções além do cabeçalho: descricao, anotacoes, clientes, relacoes, anexos. Padrão: todas.",
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ registro, secoes }) => {
      if (!temPermissao(permissions, "list-case")) return semPermissao("consultar casos");
      return texto(await consultarCaso(session, registro, secoes));
    },
  );

  server.registerTool(
    "softflow_buscar_casos",
    {
      title: "Buscar casos",
      description: [
        "Pesquisa casos com os mesmos filtros da tela de Casos (pelo menos um filtro), 20 por página, na ordem da tela: número, resumo, produto e versão, status, dev, data de abertura e link.",
        "`texto` busca só no resumo (título) do caso: contém, sem diferença de maiúsculas e acentos.",
        "Para perguntas sobre o que foi implementado (e não só sobre o título): 1) se o Brainiac estiver na conversa, busque com brainiac_search (cofre engenharia, produto do caso) as notas de caso e especificações do tema, que trazem o número do caso; 2) busque aqui pelo texto com variações do termo (nome da tela, do status, da rotina) e filtros de produto e período; 3) junte os números, abra os mais prováveis com softflow_consultar_caso (no máximo 10) para confirmar na descrição e nas anotações e diga quais confirmou e quais são só candidatos. Sem o Brainiac, faça só os passos 2 e 3 e avise que a busca ficou só no resumo.",
        "Ids de produto, versão, projeto, pessoa e status vêm de softflow_buscar_opcoes; status também aceita o nome.",
      ].join(" "),
      inputSchema: {
        texto: z.string().optional().describe("Parte do resumo do caso"),
        produto_id: idSchema.optional().describe("ID do produto"),
        versao: idSchema.optional().describe("Texto da versão (ex.: 3.07.01) ou a sequência de softflow_buscar_opcoes"),
        status: z.array(idSchema).optional().describe("Status por nome (ex.: RETORNO) ou id"),
        modulo: z.string().optional().describe("Nome do módulo"),
        projeto_id: idSchema.optional().describe("ID do projeto (sprint)"),
        setor: z.string().optional().describe("Nome do setor (ex.: SQUAD CLOUD)"),
        tipo: z.enum(["CASO", "REPORT"]).optional().describe("Tipo de abertura"),
        dev_id: idSchema.optional().describe("ID da pessoa dev atribuída"),
        qa_id: idSchema.optional().describe("ID da pessoa de QA"),
        relator_id: idSchema.optional().describe("ID de quem abriu"),
        aberto_de: DATA_SCHEMA.describe("Aberto a partir de (AAAA-MM-DD)"),
        aberto_ate: DATA_SCHEMA.describe("Aberto até (AAAA-MM-DD)"),
        producao_de: DATA_SCHEMA.describe("Em produção a partir de (AAAA-MM-DD)"),
        producao_ate: DATA_SCHEMA.describe("Em produção até (AAAA-MM-DD)"),
        nao_planejado: z.boolean().optional().describe("true: só não planejados; false: só planejados"),
        cursor: z.string().optional().describe("Cursor da próxima página, devolvido pela busca anterior"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      if (!temPermissao(permissions, "list-case")) return semPermissao("pesquisar casos");
      try {
        const r = await buscarCasos(session, input);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível buscar casos: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  server.registerTool(
    "softflow_agenda",
    {
      title: "Agenda do dev",
      description:
        "O que fazer agora: a agenda do Painel do desenvolvedor na sprint atual (projeto do setor cujo período inclui hoje). Traz os totais, os casos em andamento, os retornos (devolvidos pelo QA, vêm primeiro) e os abertos por produto na ordem da agenda, por importância, até 10 por produto e status, e as contagens de corrigidos e resolvidos. Sem pessoa_id, é a agenda da pessoa conectada. Para o detalhe de um caso, use softflow_consultar_caso.",
      inputSchema: {
        pessoa_id: idSchema.optional().describe("ID da pessoa (padrão: a conectada); outra pessoa exige a permissão do \"Ver como\" do Painel"),
        projeto_id: idSchema.optional().describe("ID do projeto (sprint); padrão: a sprint atual do setor"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      try {
        const r = await montarAgenda(session, input);
        return texto(r.texto, r.erro);
      } catch (error) {
        return texto(`Não foi possível montar a agenda: ${erroDaApi(error, "erro")}.`, true);
      }
    },
  );

  return server;
}
