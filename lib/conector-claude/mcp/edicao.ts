import type { ConectorSession } from "@/lib/api-db/with-conector-permission";
import { atualizarCaso } from "@/lib/casos/atualizar-caso";
import {
  analiseStatusComparavel,
  aplicarEdicaoReport,
  type EdicaoReportPedido,
} from "@/lib/casos/edicao/aplicar-edicao-report";
import {
  CASO_STATUS_CONCLUIDO_ID,
  CASO_STATUS_INCOMPLETO_ID,
  nowSaoPauloToApiDateTime,
  REPORT_STATUS_DUPLICADO_ID,
  REPORT_STATUS_INCOMPLETO_ID,
} from "@/lib/casos/edicao/report-analise";
import { isCasoBloqueado } from "@/lib/casos/is-caso-bloqueado";
import { buildReportUpdateFields } from "@/lib/casos/payload";
import { PREVIA_TTL_MS } from "@/lib/conector-claude/config";
import { gerarTokenAleatorio } from "@/lib/conector-claude/crypto";
import { comTokenDaConexao } from "@/lib/conector-claude/legacy-token";
import {
  getPreviaDaConexao,
  insertPrevia,
  PREVIA_ABRINDO,
  reservarPreviaParaAbertura,
  setPreviaCasoRegistro,
  setPreviaPayload,
} from "@/lib/db/claude-conector";
import { REPORT_DEV_631_DISPLAY_NAME, REPORT_DEV_631_ID } from "@/lib/report/apply-dev-631-form";
import type { ProjetoMemoriaItem } from "@/interfaces/projeto-memoria";
import type { UpdateCasoRequest } from "@/services/projeto-casos/update";
import {
  anotacaoRepetida,
  gravarAnotacao,
  lerCaso,
  numeroDoCaso,
  textoNormalizado,
} from "./anotacao";
import {
  criarCatalogosCache,
  erroDaApi,
  linkDoCaso,
  recusaPorTipo,
  type CatalogosCache,
} from "./caso";
import { normalizar, type Opcao } from "./catalogos";

const MAX_LINHAS_QUE_SAEM = 30;

/** Campo ausente não muda (decisão #35). */
export interface PrepararEdicaoInput {
  registro: string;
  resumo?: string;
  descricao?: string;
  informacoes_adicionais?: string;
  projeto_id?: string;
  versao?: string;
  modulo?: string;
  importancia?: string;
  categoria_id?: string;
  origem_id?: string;
  nao_planejado?: boolean;
  dev_id?: string;
  qa_id?: string;
  relator_id?: string;
  status?: string;
  status_analise?: string;
  anotacao?: string;
}

const ROTULO = {
  resumo: "Resumo",
  descricao: "Descrição",
  informacoes_adicionais: "Informações adicionais",
  projeto: "Projeto",
  versao: "Versão",
  modulo: "Módulo",
  importancia: "Importância",
  categoria: "Categoria",
  origem: "Origem",
  nao_planejado: "Não planejado",
  dev: "Dev atribuído",
  qa: "QA atribuído",
  relator: "Relator",
  status: "Status",
  status_analise: "Status da análise",
} as const;
type Campo = keyof typeof ROTULO;

/** `de`/`para` são os valores comparáveis (ver `valoresAtuais`); os textos, o que a pessoa lê. */
interface Mudanca {
  campo: Campo;
  de: string;
  para: string;
  deTexto: string;
  paraTexto: string;
  /** Veio de regra de report, e não do pedido. */
  automatico?: boolean;
}

/** Payload da prévia de edição, com o andamento da gravação (decisões #36 e #38). */
interface PayloadEdicao {
  registro: number;
  patch: UpdateCasoRequest;
  mudancas: Mudanca[];
  /** Outros campos de report que as regras gravam junto, só para mostrar. */
  automaticos?: string[];
  anotacao?: string;
  progresso: { editado?: boolean; anotado?: boolean };
}

const s = (v: unknown) => (v == null ? "" : String(v).trim());
/** Id do legado: `0` é "ninguém". */
const idOuVazio = (v: unknown) => (s(v) === "0" ? "" : s(v));

const ehReport = (item: ProjetoMemoriaItem) =>
  item.caso.caracteristicas?.tipo_abertura === "REPORT";

/** Valor atual de cada campo editável, na forma usada para comparar antes e depois da prévia. */
export function valoresAtuais(item: ProjetoMemoriaItem): Record<Campo, string> {
  const { caso, produto, projeto } = item;
  return {
    resumo: textoNormalizado(caso.textos?.descricao_resumo),
    descricao: textoNormalizado(caso.textos?.descricao_completa),
    informacoes_adicionais: textoNormalizado(caso.textos?.informacoes_adicionais),
    projeto: idOuVazio(projeto?.id),
    versao: s(produto?.versao),
    modulo: s(caso.caracteristicas?.modulo),
    importancia: s(caso.caracteristicas?.prioridade),
    categoria: idOuVazio(caso.caracteristicas?.categoria),
    origem: idOuVazio(caso.caracteristicas?.id_origem),
    nao_planejado: caso.flags?.nao_planejado ? "1" : "0",
    dev: idOuVazio(caso.usuarios?.desenvolvimento?.id),
    qa: idOuVazio(caso.usuarios?.qa?.id),
    relator: idOuVazio(caso.usuarios?.relator?.id),
    status: s(caso.status?.status_id),
    status_analise: ehReport(item) ? analiseStatusComparavel(item.report?.analise_status) : "",
  };
}

/** Linhas com conteúdo do texto atual que não estão no novo (perda acidental aparece na prévia). */
export function linhasQueSaem(atual: string, novo: string): string[] {
  const ficam = new Set(novo.split("\n").map((l) => l.trim()));
  return atual.split("\n").filter((l) => l.trim() && !ficam.has(l.trim()));
}

const LINHA_ORIGEM = /^\s*Aberto pelo Claude \(conector Softflow\) por .+$/;

/** Recoloca no fim a linha de origem da decisão #8 quando o texto novo não a tem. */
export function manterLinhaOrigem(atual: string, novo: string): string {
  const linha = atual.split("\n").find((l) => LINHA_ORIGEM.test(l))?.trim();
  if (!linha || novo.split("\n").some((l) => l.trim() === linha)) return novo;
  const resto = novo
    .split("\n")
    .filter((l) => !LINHA_ORIGEM.test(l))
    .join("\n")
    .trim();
  return [resto, linha].filter(Boolean).join("\n\n");
}

const comId = (nome: unknown, id: string) => {
  if (!id) return "(nenhum)";
  // Na importância o nome do catálogo costuma ser o próprio nível.
  return s(nome) === id ? id : `${s(nome) || "?"} (${id})`;
};

/** Resolve os campos pedidos contra os catálogos; só o que muda de fato entra em `mudancas`. */
async function resolverEdicao(
  cat: CatalogosCache,
  item: ProjetoMemoriaItem,
  input: PrepararEdicaoInput,
  usuario: { id: string; nome: string },
) {
  const atual = valoresAtuais(item);
  const { caso, produto, projeto } = item;
  const mudancas: Mudanca[] = [];
  const iguais: string[] = [];
  const pendencias: string[] = [];
  const patch: UpdateCasoRequest = {};
  /** Campos que, em report, dependem uns dos outros; resolvidos juntos no fim. */
  const pedido: EdicaoReportPedido = {};

  const mudar = (
    campo: Campo,
    para: string,
    deTexto: string,
    paraTexto: string,
    noPatch: UpdateCasoRequest,
  ) => {
    if (para === atual[campo]) {
      iguais.push(ROTULO[campo]);
      return;
    }
    mudancas.push({ campo, de: atual[campo], para, deTexto, paraTexto });
    Object.assign(patch, noPatch);
  };
  const vazio = (campo: Campo, dica = "") => {
    pendencias.push(`${ROTULO[campo]}: valor vazio não é aceito.${dica}`);
  };

  // Textos
  if (input.resumo !== undefined) {
    const v = textoNormalizado(input.resumo).replace(/\s*\n\s*/g, " ");
    if (v) mudar("resumo", v, atual.resumo, v, { DescricaoResumo: v });
    else vazio("resumo");
  }
  if (input.descricao !== undefined) {
    const v = textoNormalizado(input.descricao);
    if (v) {
      mudar("descricao", v, "", "", { DescricaoCompleta: v.replace(/\n/g, "\r\n") });
    } else vazio("descricao");
  }
  if (input.informacoes_adicionais !== undefined) {
    const v = manterLinhaOrigem(
      atual.informacoes_adicionais,
      textoNormalizado(input.informacoes_adicionais),
    );
    mudar("informacoes_adicionais", v, "", "", { InformacoesAdicionais: v });
  }

  // Planejamento
  const produtoId = s(produto?.id);
  if (input.projeto_id !== undefined) {
    const id = s(input.projeto_id);
    if (!id) vazio("projeto");
    else if (id === atual.projeto) iguais.push(ROTULO.projeto);
    else {
      const setor = (await cat.produtos()).find((p) => p.id === produtoId)?.setor;
      let lista = setor ? await cat.projetos(setor) : [];
      if (!lista.some((p) => p.id === id)) lista = await cat.projetos();
      const achado = lista.find((p) => p.id === id);
      if (achado) {
        const nomeDe = lista.find((p) => p.id === atual.projeto)?.nome ?? projeto?.descricao;
        mudar("projeto", id, comId(nomeDe, atual.projeto), comId(achado.nome, id), {
          Cronograma_id: Number(id),
        });
      } else {
        pendencias.push(
          `Projeto ${id} não encontrado entre os projetos disponíveis para você. Use softflow_buscar_opcoes com tipo "projeto".`,
        );
      }
    }
  }
  if (input.versao !== undefined) {
    const alvo = s(input.versao);
    if (!alvo) vazio("versao");
    else if (normalizar(alvo) === normalizar(atual.versao)) iguais.push(ROTULO.versao);
    else {
      const lista = await cat.versoes(produtoId);
      const v =
        lista.find((x) => x.id === alvo) ??
        lista.find((x) => normalizar(x.nome) === normalizar(alvo));
      if (v) {
        pedido.versao = v.nome;
        mudar("versao", v.nome, atual.versao || "(nenhuma)", v.nome, { VersaoProduto: v.nome });
      } else {
        pendencias.push(
          `Versão "${alvo}" não está aberta no produto ${s(produto?.nome)}. Use softflow_buscar_opcoes com tipo "versao" e produto_id ${produtoId}.`,
        );
      }
    }
  }
  if (input.modulo !== undefined) {
    const alvo = s(input.modulo);
    const de = atual.modulo || "(nenhum)";
    if (!alvo) mudar("modulo", "", de, "(nenhum)", { Modulo: "" });
    else if (normalizar(alvo) === normalizar(atual.modulo)) iguais.push(ROTULO.modulo);
    else {
      const m = (await cat.modulos(produtoId)).find(
        (x) => normalizar(x.nome) === normalizar(alvo),
      );
      if (m) mudar("modulo", m.nome, de, m.nome, { Modulo: m.nome });
      else pendencias.push(`Módulo "${alvo}" não existe no produto ${s(produto?.nome)}.`);
    }
  }

  const porCatalogo = async (
    campo: "importancia" | "categoria" | "origem",
    valor: string | undefined,
    buscar: () => Promise<Opcao[]>,
    nomeAtual: string | undefined,
    chave: "Prioridade" | "Categoria" | "Id_Origem",
  ) => {
    if (valor === undefined) return;
    const id = s(valor);
    if (!id) return vazio(campo);
    const lista = await buscar();
    const achado = lista.find((x) => x.id === id);
    if (!achado) {
      pendencias.push(
        `${ROTULO[campo]} ${id} não existe. Use softflow_buscar_opcoes com tipo "${campo}".`,
      );
      return;
    }
    const nomeDe = lista.find((x) => x.id === atual[campo])?.nome ?? nomeAtual;
    mudar(campo, id, comId(nomeDe, atual[campo]), comId(achado.nome, id), { [chave]: Number(id) });
  };
  const carac = caso.caracteristicas;
  await porCatalogo("importancia", input.importancia, cat.importancias, undefined, "Prioridade");
  await porCatalogo("categoria", input.categoria_id, cat.categorias, carac?.tipo_categoria, "Categoria");
  await porCatalogo("origem", input.origem_id, cat.origens, carac?.tipo_origem, "Id_Origem");

  if (input.nao_planejado !== undefined) {
    const v = input.nao_planejado ? "1" : "0";
    const sim = (x: string) => (x === "1" ? "sim" : "não");
    mudar("nao_planejado", v, sim(atual.nao_planejado), sim(v), { NaoPlanejado: Number(v) });
  }

  // Pessoas
  const pessoa = async (
    campo: "dev" | "qa" | "relator",
    valor: string | undefined,
    nomeAtual: string | null | undefined,
    chave: "AtribuidoPara" | "atribuido_qa" | "Relator",
  ) => {
    if (valor === undefined) return;
    const id = s(valor);
    const de = comId(nomeAtual, atual[campo]);
    if (campo === "qa" && id === "0") return mudar("qa", "", de, "(nenhum)", { atribuido_qa: 0 });
    if (!id) return vazio(campo, campo === "qa" ? ' Para tirar o QA, mande qa_id "0".' : "");
    const p = (await cat.pessoas()).find((x) => x.id === id);
    if (!p) {
      pendencias.push(
        `${ROTULO[campo]}: pessoa ${id} não encontrada. Use softflow_buscar_opcoes com tipo "pessoa".`,
      );
      return;
    }
    if (campo === "dev") pedido.dev = id;
    else mudar(campo, id, de, comId(p.nome, id), { [chave]: Number(id) });
  };
  const usuarios = caso.usuarios;
  await pessoa("dev", input.dev_id, usuarios?.desenvolvimento?.nome, "AtribuidoPara");
  await pessoa("qa", input.qa_id, usuarios?.qa?.nome, "atribuido_qa");
  await pessoa("relator", input.relator_id, usuarios?.relator?.nome, "Relator");

  // Status
  const resolverStatus = async (
    campo: "status" | "status_analise",
    valor: string | undefined,
    buscar: () => Promise<Opcao[]>,
  ): Promise<string | undefined> => {
    if (valor === undefined) return undefined;
    const alvo = s(valor);
    if (!alvo) {
      vazio(campo);
      return undefined;
    }
    const lista = await buscar();
    const st =
      lista.find((x) => x.id === alvo) ?? lista.find((x) => normalizar(x.nome) === normalizar(alvo));
    if (!st) {
      pendencias.push(
        `${ROTULO[campo]} "${alvo}" não existe. Use softflow_buscar_opcoes com tipo "${campo}".`,
      );
    }
    return st?.id;
  };
  const report = ehReport(item);
  pedido.status = await resolverStatus("status", input.status, cat.status);
  if (input.status_analise !== undefined && !report) {
    pendencias.push(`${ROTULO.status_analise}: só existe em report, e o ${caso.id} é um caso.`);
  } else {
    const id = await resolverStatus("status_analise", input.status_analise, cat.statusAnalise);
    if (id === REPORT_STATUS_DUPLICADO_ID && atual.status_analise !== id) {
      pendencias.push(
        `${ROTULO.status_analise}: marcar como Duplicado é só na tela, porque exige o caso relacionado: ${linkDoCaso(caso.id)}`,
      );
    } else pedido.analiseStatus = id === undefined ? undefined : analiseStatusComparavel(id);
  }

  // Dev e status: em report, as regras da tela podem mudar um por causa do outro (decisão #39).
  const r = report ? aplicarEdicaoReport(item, pedido, usuario.id) : undefined;
  const nomeDaPessoa = async (id: string) =>
    (await cat.pessoas()).find((x) => x.id === id)?.nome ??
    (id === REPORT_DEV_631_ID ? REPORT_DEV_631_DISPLAY_NAME : undefined);
  const nomeDoStatus = (buscar: () => Promise<Opcao[]>) => async (id: string) =>
    (await buscar()).find((x) => x.id === id)?.nome;

  const fechar = async (
    campo: "dev" | "status" | "status_analise",
    pedidoId: string | undefined,
    finalId: string | undefined,
    nomeAtual: string | null | undefined,
    nomeDe: (id: string) => Promise<string | undefined>,
    noPatch: (id: string) => UpdateCasoRequest,
  ) => {
    const final = finalId ?? pedidoId;
    if (final === undefined) return;
    if (pedidoId !== undefined && pedidoId !== final) {
      pendencias.push(
        `${ROTULO[campo]}: as regras de report levariam para ${comId(await nomeDe(final), final)}, e não para o valor pedido. Peça os campos separados ou ajuste o pedido.`,
      );
      return;
    }
    if (final === atual[campo]) {
      if (pedidoId !== undefined) iguais.push(ROTULO[campo]);
      return;
    }
    const deNome = atual[campo] ? ((await nomeDe(atual[campo])) ?? nomeAtual) : "";
    mudancas.push({
      campo,
      de: atual[campo],
      para: final,
      deTexto: comId(deNome, atual[campo]),
      paraTexto: comId(await nomeDe(final), final),
      ...(pedidoId === undefined ? { automatico: true } : {}),
    });
    Object.assign(patch, noPatch(final));
  };
  await fechar("dev", pedido.dev, r && idOuVazio(r.dev), usuarios?.desenvolvimento?.nome, nomeDaPessoa, (id) => ({
    AtribuidoPara: Number(id),
  }));
  await fechar("status", pedido.status, r?.status, caso.status?.descricao, nomeDoStatus(cat.status), (id) => ({
    status: Number(id),
  }));
  await fechar(
    "status_analise",
    pedido.analiseStatus,
    r?.analiseStatus,
    undefined,
    nomeDoStatus(cat.statusAnalise),
    () => ({}),
  );

  const automaticos: string[] = [];
  if (r?.reportFields) {
    Object.assign(patch, buildReportUpdateFields(r.reportFields));
    const { analiseDataConclusao } = r.reportFields;
    const conclusaoAtual = s(item.report?.analise_data_conclusao);
    if (analiseDataConclusao) {
      automaticos.push(`- Conclusão da análise: ${conclusaoAtual || "(nenhuma)"} → data e hora da gravação`);
    } else if (analiseDataConclusao === null && conclusaoAtual) {
      automaticos.push(`- Conclusão da análise: ${conclusaoAtual} → (nenhuma)`);
    }
    const responsavel = idOuVazio(item.report?.report_analise_usuario_id);
    if (responsavel !== usuario.id) {
      automaticos.push(
        `- Responsável pela análise: ${comId(item.report?.analise_usuario_nome, responsavel)} → ${comId(usuario.nome, usuario.id)}`,
      );
    }
  }

  return { patch, mudancas, automaticos, iguais, pendencias };
}

const AUTOMATICO = "[automático]";

const ehTextoLongo = (campo: Campo) => campo === "descricao" || campo === "informacoes_adicionais";

const linhaDeMudanca = (m: Mudanca) =>
  `- ${ROTULO[m.campo]}: ${m.deTexto || "(vazio)"} → ${m.paraTexto}${m.automatico ? ` ${AUTOMATICO}` : ""}`;

/** Avisos da prévia de report: efeitos que a pessoa precisa saber antes de confirmar. */
function avisosDeReport(item: ProjetoMemoriaItem, mudancas: Mudanca[], anotacao: string): string[] {
  if (!ehReport(item)) return [];
  const vaiPara = (id: number) =>
    mudancas.some((m) => m.campo === "status" && m.para === String(id));
  const avisos: string[] = [];
  if (vaiPara(CASO_STATUS_CONCLUIDO_ID)) {
    avisos.push(
      "Ao gravar, o relator e o responsável pelo feedback recebem uma mensagem no Discord avisando da conclusão.",
    );
  }
  if (
    vaiPara(CASO_STATUS_INCOMPLETO_ID) ||
    mudancas.some((m) => m.campo === "status_analise" && m.para === REPORT_STATUS_INCOMPLETO_ID)
  ) {
    if (!anotacao) avisos.push("Sem anotação explicando o que falta.");
    avisos.push("Abrir a ocorrência para os clientes é na tela do report.");
  }
  return avisos;
}

/** Uma linha "de → para" por campo; textos longos vêm inteiros, com as linhas que saem. */
function textoDasMudancas(mudancas: Mudanca[], automaticos: string[]): string[] {
  const linhas = [
    ...mudancas.filter((m) => !ehTextoLongo(m.campo)).map(linhaDeMudanca),
    ...automaticos.map((l) => `${l} ${AUTOMATICO}`),
  ];
  for (const m of mudancas.filter((x) => ehTextoLongo(x.campo))) {
    const rotulo = ROTULO[m.campo];
    if (linhas.length) linhas.push("");
    linhas.push(`${rotulo}, texto novo (substitui o atual inteiro):`, m.para || "(vazio)");
    const saem = linhasQueSaem(m.de, m.para);
    if (saem.length) {
      linhas.push("", `Linhas que saem de ${rotulo}:`);
      linhas.push(...saem.slice(0, MAX_LINHAS_QUE_SAEM).map((l) => `- ${l.trim()}`));
      const resto = saem.length - MAX_LINHAS_QUE_SAEM;
      if (resto > 0) linhas.push(`+${resto} ${resto === 1 ? "linha" : "linhas"}`);
    }
  }
  return linhas;
}

/** `softflow_preparar_edicao`: prévia "de → para" (decisão #36). Não altera nada no caso. */
export async function prepararEdicao(
  session: ConectorSession,
  input: PrepararEdicaoInput,
): Promise<{ erro: boolean; texto: string }> {
  const id = numeroDoCaso(input.registro);
  if (!id) return { erro: true, texto: "Informe o número do caso (só dígitos)." };
  const anotacao = textoNormalizado(input.anotacao);
  const temCampo = Object.entries(input).some(
    ([k, v]) => k !== "registro" && k !== "anotacao" && v !== undefined,
  );
  if (!temCampo) {
    return {
      erro: true,
      texto: anotacao
        ? "Nenhum campo para editar. Para só anotar, use softflow_anotar_caso."
        : "Informe pelo menos um campo para editar.",
    };
  }

  const item = await lerCaso(session, id);
  if (!item) return { erro: true, texto: `Caso ${id} não encontrado.` };
  const link = linkDoCaso(id);
  if (isCasoBloqueado(item.caso.flags)) {
    return {
      erro: true,
      texto: `O caso ${id} está bloqueado e não pode ser editado (aceita anotação). Link: ${link}`,
    };
  }

  const { legacyUserId, nome } = session.appUser;
  const { patch, mudancas, automaticos, iguais, pendencias } = await comTokenDaConexao(
    session.conexao,
    (auth) =>
      resolverEdicao(criarCatalogosCache(auth, legacyUserId), item, input, {
        id: String(legacyUserId),
        nome,
      }),
  );
  const resumo = valoresAtuais(item).resumo || "(sem resumo)";
  const jaEstava = iguais.length ? ["", `Já estava assim: ${iguais.join(", ")}.`] : [];
  const falta = pendencias.length
    ? [
        "",
        "Falta resolver (a gravação será recusada até corrigir e gerar outra prévia):",
        ...pendencias.map((p) => `- ${p}`),
      ]
    : [];

  if (!mudancas.length) {
    return {
      erro: pendencias.length > 0,
      texto: [
        `Nada a alterar no caso ${id}; nenhuma prévia foi gerada.`,
        `${resumo} · ${link}`,
        ...jaEstava,
        ...falta,
        ...(anotacao ? ["", "Para gravar só a anotação, use softflow_anotar_caso."] : []),
      ].join("\n"),
    };
  }

  const codigo = `pe_${gerarTokenAleatorio(9)}`;
  const payload: PayloadEdicao = {
    registro: Number(id),
    patch,
    mudancas,
    ...(automaticos.length ? { automaticos } : {}),
    ...(anotacao ? { anotacao } : {}),
    progresso: {},
  };
  await insertPrevia({
    id: codigo,
    conexaoId: session.conexao.id,
    tipo: "edicao",
    payload: payload as unknown as Record<string, unknown>,
    resumo: { pendencias },
    expiraEm: new Date(Date.now() + PREVIA_TTL_MS),
  });

  const avisos = avisosDeReport(item, mudancas, anotacao);
  const proximoPasso = [
    "",
    `Mostre esta prévia à pessoa e, só depois de ela confirmar, chame softflow_editar_caso com codigo_previa "${codigo}". Para ajustar algo, gere uma prévia nova.`,
  ];
  return {
    erro: false,
    texto: [
      `Prévia da edição do caso ${id} (código ${codigo}, vale 15 minutos). Nada foi alterado ainda.`,
      `${resumo} · ${link}`,
      "",
      ...textoDasMudancas(mudancas, automaticos),
      ...jaEstava,
      ...(anotacao ? ["", "Anotação que será adicionada:", anotacao] : []),
      ...(avisos.length ? ["", "Avisos:", ...avisos.map((a) => `- ${a}`)] : []),
      ...(falta.length ? falta : proximoPasso),
    ].join("\n"),
  };
}

function textoGravado(p: PayloadEdicao, repetida: boolean): string {
  return [
    repetida
      ? `Esta edição do caso ${p.registro} já tinha sido gravada (nada foi gravado de novo).`
      : `Caso ${p.registro} atualizado.`,
    ...p.mudancas.map((m) =>
      ehTextoLongo(m.campo)
        ? `- ${ROTULO[m.campo]}: texto ${m.para ? "substituído" : "removido"}`
        : linhaDeMudanca(m),
    ),
    ...(p.automaticos ?? []).map((l) => `${l} ${AUTOMATICO}`),
    ...(p.anotacao ? ["Anotação adicionada."] : []),
    `Link: ${linkDoCaso(p.registro)}`,
  ].join("\n");
}

/** Valor atual de um campo que mudou depois da prévia; textos longos cortados. */
const valorCurto = (v: string) => (v.length > 200 ? `${v.slice(0, 200)}…` : v) || "(vazio)";

/** A conclusão da análise é a hora da gravação, e não a da prévia. */
const patchDaGravacao = (patch: UpdateCasoRequest): UpdateCasoRequest =>
  patch.report_analise_data_conclusao
    ? { ...patch, report_analise_data_conclusao: nowSaoPauloToApiDateTime() }
    : patch;

/**
 * `softflow_editar_caso`: grava a prévia (decisão #36). Recusa se um campo que vai mudar não tem
 * mais o valor da prévia. Se a edição passou e a anotação falhou, repetir o código só tenta a
 * anotação, mesmo com a prévia vencida (decisão #38).
 */
export async function editarCaso(
  session: ConectorSession,
  codigoPrevia: string,
): Promise<{ erro: boolean; texto: string }> {
  const codigo = codigoPrevia.trim();
  const previa = await getPreviaDaConexao(codigo, session.conexao.id);
  if (!previa) {
    return {
      erro: true,
      texto: `Prévia "${codigoPrevia}" não encontrada para esta conexão. Gere uma prévia com softflow_preparar_edicao.`,
    };
  }
  const recusa = recusaPorTipo(previa.tipo, "edicao");
  if (recusa) return { erro: true, texto: recusa };
  let p = previa.payload as unknown as PayloadEdicao;
  if (previa.casoRegistro != null && previa.casoRegistro > 0) {
    return { erro: false, texto: textoGravado(p, true) };
  }
  if (previa.casoRegistro === PREVIA_ABRINDO) {
    return {
      erro: false,
      texto:
        "A gravação desta prévia já está em andamento. Aguarde alguns segundos e chame de novo com o mesmo código para ver o resultado.",
    };
  }
  if (!p.progresso.editado && previa.expiraEm.getTime() < Date.now()) {
    return {
      erro: true,
      texto:
        "A prévia venceu (15 minutos). Gere uma prévia nova com softflow_preparar_edicao e confirme com a pessoa.",
    };
  }
  const pendencias = (previa.resumo as { pendencias?: string[] }).pendencias ?? [];
  if (pendencias.length) {
    return {
      erro: true,
      texto: `A prévia tem pendências e não pode ser gravada:\n${pendencias.map((x) => `- ${x}`).join("\n")}`,
    };
  }
  if (!(await reservarPreviaParaAbertura(previa.id))) return editarCaso(session, codigoPrevia);

  const liberar = () => setPreviaCasoRegistro(previa.id, null);
  const salvar = () => setPreviaPayload(previa.id, p as unknown as Record<string, unknown>);
  const id = String(p.registro);
  try {
    // Relê depois da reserva: outra chamada pode ter avançado entre a leitura e a reserva.
    const reservada = await getPreviaDaConexao(codigo, session.conexao.id);
    if (reservada) p = reservada.payload as unknown as PayloadEdicao;

    const item = await lerCaso(session, id);
    if (!item) {
      await liberar();
      return { erro: true, texto: `Caso ${id} não encontrado.` };
    }

    if (!p.progresso.editado) {
      const atual = valoresAtuais(item);
      // Tudo já com o valor novo: a chamada anterior gravou e a resposta se perdeu.
      const jaGravado = p.mudancas.every((m) => atual[m.campo] === m.para);
      if (!jaGravado) {
        if (isCasoBloqueado(item.caso.flags)) {
          await liberar();
          return {
            erro: true,
            texto: `O caso ${id} foi bloqueado e não pode ser editado. Nada foi alterado. Link: ${linkDoCaso(id)}`,
          };
        }
        const mudaram = p.mudancas.filter((m) => atual[m.campo] !== m.de);
        if (mudaram.length) {
          await liberar();
          return {
            erro: true,
            texto: [
              `O caso ${id} mudou no Softflow depois da prévia. Nada foi alterado.`,
              ...mudaram.map((m) => `- ${ROTULO[m.campo]}: valor atual ${valorCurto(atual[m.campo])}`),
              "Gere uma prévia nova com softflow_preparar_edicao e confirme com a pessoa.",
            ].join("\n"),
          };
        }
        const r = await comTokenDaConexao(session.conexao, (auth) =>
          atualizarCaso(auth, id, patchDaGravacao(p.patch), { ultimaAnotacao: p.anotacao }),
        );
        const corpo = r.data as { success?: boolean; message?: string } | null;
        if (corpo?.success === false) {
          await liberar();
          return {
            erro: true,
            texto: `O Softflow recusou a edição: ${corpo.message || "sem motivo informado"}. Ajuste e gere uma prévia nova.`,
          };
        }
      }
      p.progresso.editado = true;
      await salvar();
      console.info(
        `[conector-claude] Caso editado: registro=${id} campos=${p.mudancas.map((m) => m.campo).join(",")} conexao=${session.conexao.id} app_user=${session.appUser.id}`,
      );
    }

    if (p.anotacao && !p.progresso.anotado) {
      const texto = p.anotacao;
      if (!anotacaoRepetida(item.caso.anotacoes, texto)) {
        await comTokenDaConexao(session.conexao, (auth) => gravarAnotacao(auth, p.registro, texto));
      }
      p.progresso.anotado = true;
      await salvar();
    }
    await setPreviaCasoRegistro(previa.id, p.registro);
    return { erro: false, texto: textoGravado(p, false) };
  } catch (error) {
    await liberar();
    console.error(`[conector-claude] Falha na edição ${previa.id}:`, error);
    const motivo = erroDaApi(error, "sem resposta da API");
    const repetir = `chame softflow_editar_caso de novo com codigo_previa "${codigo}"`;
    if (p.progresso.editado) {
      return {
        erro: true,
        texto: p.anotacao
          ? `O caso ${id} foi editado, mas a anotação não foi confirmada: ${motivo}. Para tentar só a anotação, ${repetir}. Link: ${linkDoCaso(id)}`
          : `O caso ${id} foi editado. Link: ${linkDoCaso(id)}`,
      };
    }
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status && status >= 400 && status < 500) {
      return {
        erro: true,
        texto: `O Softflow recusou a edição: ${motivo}. Ajuste e gere uma prévia nova.`,
      };
    }
    return {
      erro: true,
      texto: `Não deu para confirmar a edição do caso ${id}: ${motivo}. Para conferir e terminar, ${repetir}; o que já tiver sido gravado não é repetido.`,
    };
  }
}
