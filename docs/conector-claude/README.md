# Conector de assistentes de IA: Claude, ChatGPT e Codex (abrir, editar e consultar casos pelo chat)

> **Estado: em produção desde 2026-11-19** (`https://softflow.hostsoftcom.cloud/api/mcp`).
> Conferido no domínio público: metadados, `401` com `WWW-Authenticate`, registro do cliente,
> token endpoint com o banco de produção e a tela de autorização (cabeçalhos e volta pelo login).
> Testado no Claude de verdade em 2026-11-19 (caso 104203, aberto pelo conector). Decisões em
> [`decisoes.md`](decisoes.md); protótipo em [`prototipo/`](prototipo/).
>
> Publicados na `master` em 2026-12-01: contexto do Brainiac (decisões #16 a #21), consulta completa do
> caso + Claude Code (decisões #22 a #26) e casos em lote, busca e agenda do dev (decisões #27 a #33).
>
> **Publicado na `master` em 2026-12-16 (PR #9):** editar caso e report e escrever anotação (decisões
> #34 a #41). Sem migração e sem variável nova. **Avisar a squad**: quem já estava conectado ganhou a
> edição sem reconectar (decisão #41). Ver "Testes feitos e pendências".
>
> **Publicado na `master` em 2026-12-16 (merge `c954422`):** ChatGPT e Codex e o sheet "Assistentes de IA"
> (decisões #42 a #48). Sem migração e sem variável nova. O símbolo da OpenAI no
> ChatGPT e no Codex (decisão #49) foi publicado no mesmo dia (merge `bd0e50e`). O login de ponta
> a ponta no ChatGPT e no Codex **ainda não foi testado**: ver "Testes feitos e pendências".
>
> Onde este documento diz "o Claude", vale para os quatro clientes, salvo quando o texto cita um deles.

## O que é

O Softflow expõe um **servidor MCP** (`/api/mcp`) que cada pessoa da squad adiciona ao assistente como
**conector personalizado** na própria conta (decisão #12). Depois de conectar a conta do Softflow
uma vez, o Claude consegue, em nome dela e com as permissões dela:

- consultar os catálogos da abertura de caso (produto, versão, módulo, projeto, pessoas,
  categoria, importância, origem e status) por nome;
- montar uma **prévia** do caso com os nomes resolvidos, os padrões aplicados e o que falta;
- **abrir o caso** depois da confirmação da pessoa no chat (decisão #6);
- **abrir vários casos de uma vez** (lote): as partes de uma funcionalidade, na ordem de execução,
  como filhas de um caso pai novo ou existente, com `PARTE n/N` no título, numa prévia só e com
  retomada se parar no meio (decisões #27 a #29);
- **consultar o caso completo** pelo número, para implementar, testar ou revisar: cabeçalho,
  descrição (com passos, informações adicionais e história), anotações, clientes, relações e anexos
  com link de download (decisões #22 e #23);
- **editar um caso ou report** que já existe (textos, planejamento, pessoas e status), com prévia
  "de → para" e gravação só depois do ok (decisões #34 a #36 e #39);
- **escrever uma anotação**, quando a pessoa pede, direto ou junto com a edição (decisões #37 e #38);
- **pesquisar casos** com os filtros da tela de Casos; para "em que casos foi implementado X", o
  Claude combina o Brainiac, a busca pelo resumo e a consulta dos candidatos (decisões #30 e #31);
- mostrar a **agenda do dev**: o que fazer agora na sprint atual, como no Painel (decisões #32 e #33).

Funciona no **Claude (app e web)**, no **Claude Code**, no **ChatGPT** e no **Codex**, com uma conexão ativa
por tipo de cliente (decisões #24, #25, #42 e #43): conectar um não derruba o outro.

Fora do escopo (decisões #2, #34 e #35): abrir report, marcar report como Duplicado, abrir ocorrência,
trocar o produto, flags Liberação/Entregue/Atualização Automática, data limite, iniciar ou finalizar
produção, vincular clientes ou relações fora do lote, baixar o conteúdo dos anexos pelo MCP, excluir
caso, editar ou excluir anotação, editar vários casos numa prévia só e busca no texto completo pelo
próprio Softflow (decisão #31).

### Como fica para quem usa

Uma vez, por pessoa e por cliente. O passo a passo, com o que copiar, está no menu do usuário →
**Assistentes de IA**. **Claude (app e web)** (contas Pro ou Max; no Free cabe um só
conector personalizado):

1. No Claude, **Customize → Connectors → Add custom connector**, endereço
   `https://softflow.hostsoftcom.cloud/api/mcp` (decisão #13). O endereço também aparece, com botão
   de copiar, no menu do usuário do Softflow → **Assistentes de IA**.
2. O Claude abre **Conectar o Claude ao Softflow** (`/oauth/autorizar`). Sem sessão, a pessoa passa
   pelo login e volta para a mesma tela.
3. Confere os dados, **digita a senha do Softflow** (decisão #14) e clica em **Permitir acesso**.

**Claude Code**:

1. No terminal: `claude mcp add --transport http softflow https://softflow.hostsoftcom.cloud/api/mcp`
   (com `--scope user` vale em todos os projetos). O comando também aparece no sheet, linha **Claude
   Code**.
2. No Claude Code, `/mcp` → **softflow** → **Authenticate**. O navegador abre **Conectar o Claude
   Code ao Softflow**; o retorno é `http://localhost:<porta>/callback` (decisão #24).
3. Digita a senha do Softflow e clica em **Permitir acesso**.

**ChatGPT** (web; depende do plano, decisão #46):

1. **Plugins → + → Add custom MCP server**, nome Softflow, o mesmo endereço e **OAuth** (decisão #48; nomes
   do menu ainda não conferidos no ChatGPT real).
2. Marca **I understand and want to continue**, **Create as a plugin** e instala o plugin.
3. Digita a senha do Softflow e clica em **Permitir acesso**.

**Codex** (CLI, extensão do editor e app de desktop do ChatGPT, que dividem a configuração):

1. `codex mcp add softflow --url https://softflow.hostsoftcom.cloud/api/mcp`
2. `codex mcp login softflow`, senha do Softflow e **Permitir acesso**.

Para implementar um caso, o dev pede "implementa o caso 104203": as instruções do servidor mandam o
Claude chamar `softflow_consultar_caso` antes de começar.

No dia a dia: "abre o caso disso no Softflow, produto X, versão Y, dev Fulano" → o Claude busca os
IDs (`softflow_buscar_opcoes`), chama `softflow_preparar_caso`, mostra a prévia, e só com o "pode
abrir" chama `softflow_abrir_caso`. A resposta traz o número e o link
`https://softflow.hostsoftcom.cloud/casos/<registro>`. A DM do Discord segue a regra da tela: só
caso **não planejado**.

Funcionalidade dividida em vários casos: o Claude chama `softflow_preparar_casos` com o caso pai
(novo ou o número de um existente), os campos comuns, o `titulo_base` e as partes na ordem de
execução; mostra a prévia única e, com o ok, chama `softflow_abrir_casos`. Cada parte sai como
`<titulo_base> — PARTE n/N — <titulo>` (zero à esquerda a partir de 10), filha do pai.

"Em que casos foi implementado X?": o Claude busca no Brainiac (notas de caso e especificações),
depois `softflow_buscar_casos` pelo resumo com variações do termo e confirma até 10 candidatos com
`softflow_consultar_caso`. "O que eu tenho para fazer hoje?": `softflow_agenda`.

Corrigir um caso: "passa o 104203 para a sprint 12.02 e suspende, porque falta o layout" → o Claude lê
o caso, chama `softflow_preparar_edicao` só com o que muda, mostra a prévia e, com o ok, chama
`softflow_editar_caso`. "Anota no 104203 que o cliente confirmou" → `softflow_anotar_caso`, sem prévia.

No Softflow, as conexões aparecem e são desfeitas pelo menu do usuário → **Assistentes de IA** (com a
quantidade: "2 conectados" ou "Não conectado"), que abre um **sheet lateral** pela direita (500 px; tela
cheia no celular; decisões #10, #44 e #45):

- **Softflow:** sempre as quatro linhas (Claude, Claude Code, ChatGPT, Codex). Conectada, a linha mostra
  "Conectado · usado há 5 minutos" (a data da conexão no `title`) e o botão de desconectar, que pede
  confirmação numa janela própria e só afeta aquele cliente. Sem conexão, **Como conectar** abre os passos
  abaixo da linha, um cliente por vez, com o endereço ou o comando dentro do passo que o usa (decisão #26).
- Abaixo, "Seu perfil permite: abrir, editar e anotar", conforme as permissões da pessoa.
- **Brainiac:** ver a seguir.

### Brainiac

Sem o Brainiac, o Claude abre casos mas não conhece os produtos, os padrões da squad nem a skill de
planejamento. Como cada pessoa usa a própria conta (decisão #12), o conector é quem aponta o
caminho (decisão #16):

- as **instruções do servidor MCP** mandam ler a skill `xp-planejar` do catálogo do Brainiac
  (`brainiac_skills_list` + `brainiac_skill_read`) antes de planejar ou escrever um caso e, sem o
  Brainiac na conversa, avisar uma vez que dá para conectá-lo; abrir um caso já planejado não
  depende dele;
- o `softflow_eu` repete o lembrete numa linha fixa, para o cliente que não repassa as instruções;
- o sheet **recomenda** o Brainiac sempre, com a pílula "Recomendado", o motivo e sem status (o Softflow
  não sabe se a pessoa conectou; decisão #17). **Como conectar** abre os passos (login de colaborador
  Softcom → **Entrar no Brainiac** → **Autorizar acesso**), só para o Claude, com o aviso de que ChatGPT
  e Codex ainda serão confirmados (decisão #47). Endereço e **OAuth Client ID** (o Brainiac
  não usa DCR; vai em **Advanced settings**) vêm de `BRAINIAC_MCP_URL` e
  `BRAINIAC_OAUTH_CLIENT_ID` (decisões #18 e #21); sem uma delas, o campo some e o texto fica.

Se a `xp-planejar` ainda não estiver publicada no catálogo, a busca volta vazia e o Claude segue só
com as regras do conector; nada a tratar no Softflow.

## Arquitetura

```text
Claude (claude.ai)                          Softflow (Next)                          API Soft Flow
──────────────────                          ───────────────                          ─────────────
metadados  ───────────────────────────────► /.well-known/oauth-protected-resource[/api/mcp]
                                            /.well-known/oauth-authorization-server
registro (DCR) ───────────────────────────► POST /api/oauth/register
navegador da pessoa ──────────────────────► /oauth/autorizar ── POST /api/oauth/autorizar
                                              └─ senha → token próprio da conexão ───────► POST /auth/login
troca do código (PKCE S256) ──────────────► POST /api/oauth/token
ferramentas (Bearer) ─────────────────────► POST /api/mcp ── token da conexão ───────────► /auxiliar/*, /projeto-casos,
                                                              (renova com POST /auth/refresh)  /projeto-memoria/{id}
```

O Softflow é servidor de autorização OAuth 2.1 (só para os clientes da lista) e servidor MCP (decisão #3).
A API Soft Flow não mudou.

### Rotas

| Rota | Papel |
|------|-------|
| `app/.well-known/oauth-protected-resource/[[...path]]/route.ts` | RFC 9728: `resource` = `<SOFTFLOW_PUBLIC_URL>/api/mcp` |
| `app/.well-known/oauth-authorization-server/route.ts` | RFC 8414: endpoints, só `S256`, `token_endpoint_auth_methods_supported: ["none"]`, `authorization_response_iss_parameter_supported: true` (RFC 9207; faz o ChatGPT e o Codex usarem o endereço de retorno fixo); não anuncia CIMD |
| `app/api/oauth/register/route.ts` | DCR; só aceita os endereços de retorno da lista (decisões #4, #24 e #42); rate limit por IP; registro recusado vai para o log com `client_name`, endereços e método de autenticação |
| `app/oauth/autorizar/page.tsx` | Tela de consentimento (fora do shell, layout do login); o servidor valida o pedido e a sessão e passa o tipo do cliente, que define nome, logo e textos. No erro, usa o nome quando dá para saber qual é; senão, "Volte ao aplicativo" |
| `app/api/oauth/autorizar/route.ts` | "Permitir acesso"/"Cancelar": login com a senha, cria a conexão com o `tipo_cliente` (revoga a anterior do mesmo tipo), gera o código; senha errada = 422 |
| `app/api/oauth/token/route.ts` | `authorization_code` (PKCE S256) e `refresh_token` com rotação; form ou JSON; erros OAuth (`invalid_grant`...) |
| `app/api/mcp/route.ts` | MCP Streamable HTTP sem estado, resposta JSON (sem SSE); GET/DELETE = 405 |
| `app/api/db/claude-conexao/route.ts` | `GET`: `conectado` (alguma ativa), `conexoes: [{ tipo, conectadoEm, ultimoUsoEm }]`, `podeAbrirCaso`, `podeEditarCaso`, `podeAnotar`, `enderecoConector`, `brainiac: { endereco, clientId }`. `DELETE ?tipo=` (um de `TIPOS_CLIENTE`) desconecta um tipo; sem `tipo`, todas |

### Código

| Onde | O que faz |
|------|-----------|
| `lib/conector-claude/config.ts` | `SOFTFLOW_PUBLIC_URL`, endereço do MCP, callbacks permitidos (`isRedirectUriPermitida`, `isRedirectUriLoopback`), tipos de cliente (`TIPOS_CLIENTE`, `NOME_TIPO_CLIENTE`, `resolverTipoCliente`), TTLs (código 5 min, access 1 h, refresh 30 dias, prévia 15 min); `getBrainiacConector()` (`BRAINIAC_MCP_URL`, `BRAINIAC_OAUTH_CLIENT_ID`) |
| `lib/conector-claude/crypto.ts` | Tokens aleatórios, hash SHA-256, PKCE S256, AES-256-GCM com `CLAUDE_CONECTOR_CHAVE` |
| `lib/conector-claude/legacy-token.ts` | Login do token da conexão, `comTokenDaConexao` (em 401 renova uma vez; falhou = conexão expirada) |
| `lib/conector-claude/pedido-autorizacao.ts` | Valida o pedido OAuth (cliente, `redirect_uri`, PKCE, `resource`) e devolve o `tipoCliente`; usado pela tela e pela rota. `tipoClienteDoPedidoInvalido` só para o texto do erro |
| `lib/conector-claude/linha-origem.ts` | "Aberto pelo <cliente> (conector Softflow) por <nome>." (decisões #8 e #43): monta (abertura e lote) e reconhece a dos quatro clientes (edição) |
| `lib/api-db/with-conector-permission.ts` | Espelho do `withPermission` a partir do Bearer do Claude: valida o access token, recalcula as permissões (`syncAppUserAndPermissions`), rate limit 60/min por conexão, `401` com `WWW-Authenticate` |
| `lib/conector-claude/mcp/servidor.ts` | `McpServer` por requisição com as 12 ferramentas e as instruções de uso |
| `lib/conector-claude/mcp/catalogos.ts` | Catálogos normalizados (id/nome), busca sem acento; inclui status de caso e de report (`listarStatus`) e o período dos projetos |
| `lib/conector-claude/mcp/caso.ts` | `resolverCaso` (resolução, padrões, pendências, payload; sem gravar), `criarCatalogosCache` (cada catálogo uma vez por requisição), prévia e abertura idempotente de um caso; `recusaPorTipo` (código de prévia de outro tipo diz qual ferramenta usar) |
| `lib/conector-claude/mcp/lote.ts` | Lote (decisões #27 a #29): títulos `PARTE n/N`, descrição do pai com as partes, prévia única `pl_...`, abertura em ordem com "É FILHO DE" na parte e "É PAI DE" no pai (o legado não cria o inverso) e andamento gravado na prévia para a retomada |
| `lib/conector-claude/mcp/busca.ts` | Busca (decisões #30 e #31): status por nome, versão pela sequência ou texto, cursor próprio (o legado só pagina por cursor) e uma linha por caso |
| `lib/conector-claude/mcp/agenda.ts` | Agenda (decisões #32 e #33): sprint atual pela data, `agenda-dev` + `projeto-memoria` por linha da agenda (abertos na sprint, retornos sem ela, como o Painel), formatação pura |
| `lib/conector-claude/mcp/edicao.ts` | Edição (decisões #34 a #40): resolve os campos, monta o "de → para" e a prévia `pe_...`; na gravação relê o caso, recusa se um campo mudou, manda o PATCH e depois a anotação, com o andamento na prévia |
| `lib/conector-claude/mcp/anotacao.ts` | Leitura do caso, anotação direta (decisão #37) e a checagem que evita anotação repetida |
| `lib/casos/edicao/aplicar-edicao-report.ts` | Regras de report da tela sem formulário (decisão #39): versão → status → análise, com `computeCasoEditSync` entre os passos e `computeCasoEditSave` no fim |
| `lib/casos/filtros-busca.ts` | Filtros resolvidos → parâmetros do `GET /projeto-memoria` (mesmos nomes da tela de Casos), puro |
| `lib/conector-claude/mcp/consulta.ts` | Consulta completa (decisões #22 e #23): uma chamada a `GET /projeto-memoria/{id}` e as seções em Markdown (textos, anotações, clientes, relações, anexos via `listCaseAttachmentsByRegistro` + `createCaseAttachmentSignedDownloadUrl`); formatadores puros exportados |
| `lib/db/claude-conector.ts` | Drizzle das tabelas novas |
| `lib/validators/db/claude-conector.ts` | Zod do DCR, do pedido/autorização e do token endpoint |
| `components/conector-claude/autorizar/` | Tela de autorização (layout, permissões, senha, erro, sem sessão) |
| `components/conector-claude/assistentes-ia/` | Sheet "Assistentes de IA": `index.tsx` (cabeçalho, carregando, erro), `secao-softflow.tsx` (uma linha por cliente), `instrucoes-softflow.tsx` (passos de cada cliente), `secao-brainiac.tsx`, `confirmar-desconexao.tsx` (janela própria), `botao-como-conectar.tsx`, `endereco-copiavel.tsx`, `passos-numerados.tsx`, `cabecalho-secao.tsx`, `utils.ts` (`CLIENTES`) e `conexao-pill.tsx` (também no menu) |
| `components/conector-claude/logo-cliente.tsx` | Logo por tipo (decisão #20), no sheet e na autorização. `public/images/claude.svg` é o `ClaudeIcon-Rounded.svg` do press kit oficial da Anthropic (anthropic.com/news → "Download press kit"), sem alteração. `openai-blossom-black.svg` e `-white.svg` são o símbolo oficial do `OpenAI-logos.zip` (openai.com/brand), sem alteração, um por tema, para ChatGPT e Codex (decisão #49) |
| `services/conector-claude/`, `hooks/conector-claude/`, `hooks/claude-conexao/` | Front da autorização e da conexão |

### Tabelas (migrações `0011_conector_claude`, `0012_conector_claude_tipo_cliente` e `0013_conector_claude_previa_tipo`)

`oauth_clientes` (DCR), `oauth_codigos` (hash, uso único, 5 min), `claude_conexoes` (uma ativa por
pessoa **e por `tipo_cliente`** `claude` | `claude-code` | `chatgpt` | `codex`, decisões #25 e #43; token
Soft Flow cifrado; hashes dos tokens do Claude; `ultimo_uso_em`; `motivo_revogacao` `usuario` |
`expirado` | `reconectou`) e `claude_previas_caso` (`tipo` `caso` | `lote` | `edicao`; payload pronto, resumo,
15 min, `caso_registro`; `-1` enquanto a abertura está reservada; no lote, o `payload` guarda também
o andamento e `caso_registro` recebe o número do pai quando o lote termina; na
edição, o `payload` guarda o PATCH, o valor anterior de cada campo, a anotação e o andamento).

### Token Soft Flow da conexão

No "Permitir acesso", a senha digitada vai uma vez para `POST /auth/login` e o token devolvido
(próprio da conexão, separado do cookie) é gravado cifrado (decisões #7 e #14). O login não derruba
as outras sessões da pessoa (conferido). Em 401 da API, o servidor renova com `POST /auth/refresh`
**usando o próprio token da conexão** (o refresh invalida o token anterior, por isso nunca é feito
com o token do navegador; ver P1). Se a renovação falhar, a conexão vira `expirado` e o Claude
recebe `401`, pedindo reconexão. Sair do Softflow não derruba o conector (o logout só apaga o
cookie).

### Ferramentas

| Ferramenta | Permissão | Anotação |
|------------|-----------|----------|
| `softflow_eu` | conexão válida | somente leitura |
| `softflow_buscar_opcoes` (`tipo`, `busca?`, `produto_id?`) | conexão válida | somente leitura |
| `softflow_preparar_caso` | `create-case` | somente leitura (só grava a prévia) |
| `softflow_abrir_caso` (`codigo_previa`) | `create-case` | escreve, idempotente |
| `softflow_consultar_caso` (`registro`, `secoes?`) | `list-case` (anexos: `list-case-attachment`) | somente leitura |
| `softflow_preparar_casos` (`pai`, `comum`, `titulo_base`, `casos` de 2 a 15) | `create-case` (pai existente: `list-case`) | somente leitura (só grava a prévia) |
| `softflow_abrir_casos` (`codigo_previa`) | `create-case` | escreve, idempotente, com retomada |
| `softflow_preparar_edicao` (`registro` e só os campos que mudam, `anotacao?`) | `edit-case` | somente leitura (só grava a prévia) |
| `softflow_editar_caso` (`codigo_previa`) | `edit-case` | escreve, substitui valores, idempotente |
| `softflow_anotar_caso` (`registro`, `texto`) | `list-case` | escreve, só acrescenta |
| `softflow_buscar_casos` (filtros da tela de Casos, `cursor?`) | `list-case` | somente leitura |
| `softflow_agenda` (`pessoa_id?`, `projeto_id?`) | conexão válida; outra pessoa: `audit-all-users` | somente leitura |

**Lote:** a prévia mostra os campos comuns, o pai (existente, com resumo e link, ou novo, com a
descrição e a lista das partes no fim) e uma linha por parte (título final, dev, QA, o que sobrepõe).
Uma pendência em qualquer parte bloqueia o lote. A abertura cria o pai novo, depois cada parte e as
duas relações dela antes da seguinte, gravando cada passo; se parar, a resposta lista o que foi feito
e a mesma chamada continua (vale mesmo com a prévia vencida, se já tinha começado). A linha de origem
das partes é "(lote de N casos, pai X)" e a do pai novo "(caso pai de um lote de N casos)".

**Edição:** campo ausente não muda; `descricao` e `informacoes_adicionais` substituem o texto inteiro, e
a prévia lista as linhas que saem. Só o que muda de fato entra na prévia e no PATCH. A linha "Aberto
pelo …" é recolocada se sumir, com o cliente que abriu, seja qual for o que edita. Caso bloqueado é recusado. A gravação relê o caso: se um campo da
prévia mudou no Softflow, recusa e mostra o valor atual; se todos já têm o valor novo, trata como
gravado. Se a edição passou e a anotação falhou, repetir o código só tenta a anotação, mesmo com a
prévia vencida. Os nomes dos campos vão para o log; os textos, nunca.

**Edição de report:** versão, `status`, `status_analise` e dev seguem as regras da tela (tabela na
especificação, no histórico; se divergir, vale o código). O que veio de regra sai com `[automático]`,
inclusive conclusão e responsável pela análise. Pedido que a regra desfaria vira "Falta resolver";
Duplicado (26) é só na tela; a data limite nunca vai no PATCH. Concluir (9) manda a DM no Discord ao
relator e ao responsável pelo feedback, com a anotação da edição, e a prévia avisa.

**Anotação:** quebras viram `\r\n`, caso bloqueado aceita e vale para report. A mesma anotação, se for a
mais recente e tiver menos de 10 minutos, não é gravada de novo.

**Busca:** pelo menos um filtro; 20 por página na ordem da tela; `texto` vai para `descricao_resumo`,
que o legado busca como "contém", sem diferença de maiúsculas e acentos (conferido). O legado ignora
`page` e só pagina por cursor: a ferramenta devolve um cursor próprio com o do legado e o número da
página ("página p de n"). Status por nome ou id (catálogo `/auxiliar/status`, só `CASO` ou só
`REPORT`).

**Agenda:** sem `projeto_id`, a sprint é o projeto do setor da pessoa cujo período inclui hoje (o de
início mais recente se houver mais de um; sem nenhum, a agenda geral). Com a sprint, o `agenda-dev`
traz só as linhas daquela sprint; sem casos nos produtos da agenda, vem vazio e o texto aponta o
Painel. Cada linha (produto + versão) busca até 10 abertos (status 1 e 2, na sprint) e 10 retornos
(status 4, sem a sprint), só quando a contagem é maior que zero, ordenados por importância e número.
"Em andamento" são os casos com `status_tempo = INICIADO`.

`softflow_consultar_caso` devolve o cabeçalho (produto, versão, projeto, status, dev, QA, relator,
importância, categoria, link) e, só quando têm conteúdo: `## Descrição`, `## Passos para
reproduzir`, `## Informações adicionais`, `## História` (texto do legado com `\r\n` → `\n`),
`## Anotações (n)` (da mais recente; acima de 30, as 30 e "+n anotações antigas no Softflow"),
`## Clientes (n)`, `## Relações (n)` (com o link do caso relacionado) e `## Anexos (n)` (nome,
tamanho, data e link assinado que vence em 5 minutos; sem a permissão, "Seu perfil não permite ver
os anexos"). `secoes` (`descricao`, `anotacoes`, `clientes`, `relacoes`, `anexos`; padrão todas)
restringe o que vem além do cabeçalho.

Padrões da prévia iguais aos da tela: importância `3`, categoria `4`, origem `4`, relator = a
pessoa conectada. Versão aceita a sequência do catálogo ou o texto exato. Campo inválido vira
"Falta resolver" e a abertura recusa a prévia. O tamanho dos textos não é validado (decisão #15):
se o legado recusar, a mensagem volta e o Claude gera outra prévia. Informações adicionais
terminam com `Aberto pelo <cliente> (conector Softflow) por <nome>.` (decisões #8 e #43).

### Segurança

`redirect_uri` só da lista (Claude e `https://chatgpt.com/connector_platform_oauth_redirect`), por
igualdade exata, ou loopback: `http://localhost|127.0.0.1:<porta>/callback` (Claude Code e Codex) e
`http://127.0.0.1:<porta>/callback/<id>` (Codex), regex no texto cru, sem query nem fragmento (RFC 8252,
decisões #24 e #42). No loopback sem `<id>`, o tipo sai do `client_name` do registro, que o próprio cliente
informa: serve para rótulo e para separar conexões, nunca para dar permissão. PKCE S256 obrigatório (é o que protege o loopback); tokens do Claude
e códigos só como hash; token Soft Flow cifrado e nunca devolvido; reuso de código revoga a
conexão; `/oauth/autorizar` com `X-Frame-Options: DENY` e `frame-ancestors 'none'`
(`next.config.js`); POST da autorização com checagem de `Origin` e cookie `SameSite=Lax`; rate limit
no `register`, no `token`, nas tentativas de senha (10 a cada 15 min) e por conexão no MCP (em
memória, o deploy tem uma réplica); log de cada conexão, desconexão, caso aberto, edição e
anotação.

## O que é reaproveitável

- `lib/casos/criar-caso.ts`: criação de caso + DM do Discord, fora da rota (usada pela tela e pelo
  conector).
- `lib/casos/atualizar-caso.ts` e `lib/casos/criar-anotacao.ts`: PATCH (com a DM de report concluído) e
  anotação, fora das rotas.
- `lib/casos/edicao/`: as regras da tela de edição de caso e report, puras; `aplicarEdicaoReport` roda
  tudo sem formulário.
- `buildReportUpdateFields` (`lib/casos/payload.ts`): campos `report_*` do PATCH.
- `lib/casos/payload.ts` e `lib/casos/versao-produto.ts`: helpers puros de payload e versão, sem
  React (os arquivos de `components/casos/shared/` só reexportam).
- `lib/auxiliar/catalogos.ts`: chamadas dos catálogos `/auxiliar/*` recebendo o `Authorization`.
- `withConectorPermission` e `comTokenDaConexao`: qualquer ferramenta nova do MCP usa os dois.
- `resolverCaso` + `criarCatalogosCache`: resolver vários casos sem repetir os catálogos (o lote usa).
- `lib/casos/filtros-busca.ts`: montar a busca do `projeto-memoria` no servidor, sem catálogos do
  navegador (a busca e a agenda usam).
- `escolherSprintAtual` (`agenda.ts`): sprint do setor pela data.
- `getSafeInternalReturnPath` aceita `/oauth/autorizar?` com URL na query sem segunda decodificação.

## Como estender

- **Ferramenta nova** (ex.: abrir report, fora do escopo da decisão #2): registrar em
  `lib/conector-claude/mcp/servidor.ts` com `title`, `description` em pt-BR, anotações corretas e
  checagem de permissão com `temPermissao`; chamar a API dentro de `comTokenDaConexao`. Se escrever
  algo, seguir o padrão prévia → confirmação → abertura idempotente.
- **Outro cliente** (ex.: Gemini): a lista é fechada (decisão #42), então exige decisão do usuário. Depois:
  o endereço em `REDIRECT_URIS_PERMITIDAS`, o tipo em `TIPOS_CLIENTE`, `NOME_TIPO_CLIENTE` e
  `resolverTipoCliente` (`config.ts`), a linha em `CLIENTES` (`assistentes-ia/utils.ts`), os passos em
  `INSTRUCOES` (`instrucoes-softflow.tsx`) e o logo em `logo-cliente.tsx`. Sem migração. Se o registro for
  recusado, o log diz o que o cliente pediu.
- **Campo novo na edição**: `ROTULO`, `valoresAtuais`, `PrepararEdicaoInput` e `resolverEdicao` em
  `edicao.ts`, e o `inputSchema` em `servidor.ts`. Se for de report e depender de outro campo, a regra
  entra em `lib/casos/edicao/`, usada também pela tela, nunca no conector.
- **Permissão nova na autorização**: um item em `PODE` (`autorizar/permissoes-lista.tsx`) com a
  `permissao`; o riscado e o aviso amarelo saem dele.
- **Seção nova na consulta**: acrescentar a `SECOES_CONSULTA` e um formatador puro em
  `consulta.ts`; o enum de `secoes` da ferramenta vem da mesma lista.
- **CIMD** ("Use Claude's published identity"): anunciar `client_id_metadata_document_supported` e
  aceitar `client_id` como URL; hoje é só DCR.
- **Trocar a chave** `CLAUDE_CONECTOR_CHAVE` invalida todas as conexões.

## Testes feitos e pendências

Testado em 2026-11-19 (detalhes no "Andamento" abaixo): catálogos e abertura pela tela depois da
refatoração; metadados, DCR, autorização com senha, troca de código com PKCE, refresh com rotação,
reuso de código; tela de autorização (estados, cabeçalhos, 390px); as 5 ferramentas com o cliente
MCP do SDK, incluindo abertura simultânea sem duplicar; menu, modal e desconectar.

Pendente:

- ~~Teste no Claude de verdade~~: feito em 2026-11-19 pelo usuário. O Claude conectado
  identificou a pessoa (`softflow_eu`), resolveu produto, versão, projeto e dev pelo nome, mostrou a
  prévia e, depois do ok, abriu o caso **104203** (produto Softflow, versão MELHORIA, projeto 3278);
  a consulta pelo número confirmou o caso igual à prévia.
- ~~Passo 7 da skill `planejar-softcom`~~: ajustado em 2026-11-25 (abre o caso pelo conector e, sem
  ele, entrega o texto para colar). A mesma skill foi proposta ao catálogo do Brainiac como
  `xp-planejar` (ver "Brainiac").
- **Contexto do Brainiac** (2026-11-25), conferido na `dev`: lint dos arquivos alterados e
  `npm run build`; instruções novas e as 5 ferramentas pelo cliente MCP do SDK (transporte em
  memória); modal conectado, sem conexão e sem as variáveis do Brainiac (dados trocados só no
  navegador), rótulos dos três botões de copiar, mobile em 390px com rolagem até o rodapé; tela de
  autorização com os logos. Publicado em 2026-12-01. **Falta:** confirmar `BRAINIAC_MCP_URL` e
  `BRAINIAC_OAUTH_CLIENT_ID` no `.env` da VPS e conferir no Claude de verdade que ele lê a `xp-planejar` (depende de
  ela estar publicada no catálogo do Brainiac). A linha nova do `softflow_eu` só foi conferida no
  código: a ferramenta precisa de uma conexão real.
- **Consulta completa e Claude Code** (2026-11-25), conferido na `dev` (detalhes no "Andamento"):
  formatação das seções com o JSON real de casos e anexos reais no S3; 22 endereços de retorno;
  DCR loopback; tela "Conectar o Claude Code"; `GET`/`DELETE` por tipo; modal em todos os estados
  e em 390px; desconectar o Claude Code sem derrubar a conexão real do Claude. Migração `0012`
  aplicada no banco do `.env` (2026-11-25). **Falta:** (a) o ponta a ponta no Claude Code
  (`claude mcp add` + `/mcp` → Authenticate → senha → ferramentas), conferindo que a conexão do
  Claude no app continua; (b) `softflow_consultar_caso` com uma conexão real num caso com relação
  (nenhum caso recente tinha; a seção foi conferida com uma relação montada; o pai de teste 104305
  agora tem três). Publicado em 2026-12-01.
- **Casos em lote, busca e agenda** (2026-11-25), conferido na `dev` (detalhes no "Andamento"): busca
  com os parâmetros reais na API de dev (texto, filtros combinados, cursor); agenda montada com os
  dados reais de um dev e a sprint pela data; lote de 3 com pai novo aberto de verdade, com falha
  forçada, retomada e repetição sem duplicar; prévia de 12 partes; as 9 ferramentas pelo cliente MCP
  do SDK. Migração `0013` aplicada no banco do `.env` (2026-11-25). **Falta:** (a) as três
  ferramentas com uma conexão real no Claude (a busca e a agenda só rodaram com os mesmos parâmetros
  pelo proxy da tela, e o lote pela sessão do navegador); (b) atualizar o passo 7 da skill `xp-planejar` no Brainiac para usar
  `softflow_preparar_casos` quando o planejamento gerar vários casos (a skill mora no Brainiac, fora
  deste repositório). A API de dev levou de 11 a 35 s por busca com texto; a agenda faz até duas
  chamadas por linha da agenda.
- **Editar caso e anotar** (2026-12-16), conferido na `dev` (detalhes no "Andamento"): regras, corrida,
  falha e repetição com a API simulada; 204 combinações de report iguais às da tela; campos de caso e
  de report na API de dev; autorização com três perfis e modal, no desktop e em 390px. **Falta:** (a)
  publicar, avisando a squad (decisão #41); (b) editar e anotar com uma conexão real no Claude, o que
  exercita a prévia `pe_` no Postgres (nos testes ela ficou em memória, porque o banco do `.env` é o da
  produção) e o nome da pessoa na aba Histórico (critério 11); (c) concluir um report pelo conector, com
  a DM; (d) atualizar o passo 7 da skill `xp-planejar` no Brainiac com a edição e a anotação (a skill
  mora no Brainiac, fora deste repositório).
- **ChatGPT e Codex** (2026-12-16), conferido na `dev`: endereços e tipos (12 aceitos, 24 recusados), linha de
  origem, metadados e recusas do registro; sheet sem conexão, com uma, duas e quatro, erro, carregando,
  perfis sem permissão, desconectar, tema escuro e 390 px, com os dados trocados só no navegador; autorização
  com ChatGPT, Codex e Claude Code por uma rota temporária, já removida, e o erro na rota real. Publicado em
  2026-12-16 e conferido no domínio público: metadados com o emissor, `401` do `/api/mcp`, registro com
  endereço desconhecido recusado e a tela de erro da autorização. **Falta**, agora em produção: (a) ChatGPT de ponta a ponta: conectar, consultar, preparar e abrir
  (critério 1), o que também mostra se o plano da squad grava (decisão #46) e os nomes do menu (decisão #48). A
  OpenAI não documenta o que o ChatGPT manda no registro; se for recusado, procurar "Registro recusado" no
  log; (b) Codex pela CLI e pela extensão (critério 2); o registro só foi conferido no código-fonte dele;
  (c) as quatro conexões da mesma pessoa ao mesmo tempo (critério 3) e a linha de origem em casos reais
  (critério 4); (d) **reconectar o Claude e o Claude Code e deixar o acesso renovar**, porque os metadados
  passaram a anunciar o emissor (critério 5); (e) perguntar à Squad IA se o Brainiac aceita ChatGPT e Codex
  (decisão #47).
- `npm run lint` não roda no Next 16 (`next lint` foi removido; o script trata `lint` como pasta).
  Por enquanto, rodar `npx eslint <arquivos>`.
- O aviso "Claude desconectado" foi corrigido (`mutateAsync`) depois do teste e não foi reconferido.
- **Não excluir** 104140, 104141, 104143 nem 104305 a 104308: eram casos de teste, mas a base de dev
  foi restaurada de uma cópia da produção (visto em 2026-12-16) e esses números agora são casos reais.

## Protótipo

[`prototipo/conector-claude-prototipo.html`](prototipo/conector-claude-prototipo.html) e as capturas
em [`prototipo/capturas/`](prototipo/capturas/) são a referência de estrutura usada. A tela
implementada acrescenta o campo **Senha do Softflow** (decisão #14), que o protótipo não tem. O
modal em duas colunas segue [`prototipo/modal-duas-colunas.html`](prototipo/modal-duas-colunas.html)
(capturas `11` a `13`); as alternativas descartadas estão em
[`prototipo/modal-propostas.html`](prototipo/modal-propostas.html). O modal foi substituído pelo sheet de
[`prototipo/assistentes-ia.html`](prototipo/assistentes-ia.html) (capturas `16` a `25`); os passos do ChatGPT
diferem dele pela decisão #48.

## Histórico da implementação

### Especificação da mudança de 2026-12-16: ChatGPT e Codex

> Implementada em 2026-12-16 (ver "Andamento da implementação"). Decisões #42 a #48 em
> [`decisoes.md`](decisoes.md). Fontes conferidas em 2026-12-16:
> [autenticação de MCP da OpenAI](https://developers.openai.com/plugins/build/auth),
> [MCP no Codex](https://learn.chatgpt.com/docs/extend/mcp) e
> [modo desenvolvedor do ChatGPT](https://developers.openai.com/api/docs/guides/developer-mode).

#### Situação de hoje

As ferramentas do MCP servem para qualquer cliente; o que barra é o login (`isRedirectUriPermitida`).

| Cliente | Endereço de retorno | Hoje |
|---------|---------------------|------|
| ChatGPT | `https://chatgpt.com/connector/oauth/<id>`, ou `https://chatgpt.com/connector_platform_oauth_redirect` se o servidor anuncia o emissor | recusado |
| Codex (CLI, extensão e app de desktop do ChatGPT, que dividem a configuração) | `http://127.0.0.1:<porta>/callback/<id>`; sem o `<id>` em parte dos casos, se o servidor anuncia o emissor | com `<id>`, recusado |

Já atendido: DCR, PKCE S256, cliente público (`none`), `resource` e o `iss` na resposta da autorização.

#### O que muda

1. **Anunciar o emissor:** `authorization_response_iss_parameter_supported: true` nos metadados do servidor
   de autorização. O `iss` já é enviado; conferir que vai também em **toda** resposta de erro. Com isso, o
   ChatGPT usa o endereço fixo, que entra na lista por igualdade exata. O endereço com `<id>` não entra.
2. **Codex:** aceitar `http://127.0.0.1:<porta>/callback/<id>`, com `<id>` só de letras, números, `-` e
   `_`, sem query nem fragmento, além do `/callback` que já passa.
3. **Tipos `chatgpt` e `codex`** em `TIPOS_CLIENTE` (coluna de texto, sem migração). ChatGPT sai do
   endereço. Codex com `<id>` também; sem `<id>`, o endereço é igual ao do Claude Code, então o tipo sai do
   `client_name` do registro. Esse nome é informado pelo próprio cliente: serve para rótulo e para separar
   conexões, nunca para dar permissão.
4. **Linha de origem** pelo tipo da conexão (`linhaOrigemClaude`, incluindo lote e a regra que preserva a
   linha na edição).
5. **Telas** (protótipo aprovado, decisões #44 e #45): estrutura e textos em
   [`prototipo/assistentes-ia.html`](prototipo/assistentes-ia.html), aparência nas capturas `16` a `25` de
   [`prototipo/capturas/`](prototipo/capturas/).
   - **Menu do usuário:** o item "Claude" vira "Assistentes de IA", com "Claude, ChatGPT e Codex" e a
     quantidade de conexões ("2 conectados" ou "Não conectado").
   - **Sheet:** substitui o modal em duas colunas. Uma linha por cliente: conectado mostra "Conectado · usado
     há 5 minutos" e o botão de desconectar; sem conexão, "Como conectar" abre os passos abaixo da linha, um
     cliente por vez. Abaixo, o que o perfil permite (abrir, editar, anotar) e a seção do Brainiac. Fecha
     pelo X, Esc ou clique fora. A confirmação de desconectar é uma janela própria. Carregando e erro
     continuam como hoje, no novo formato.
   - **Autorização:** nome, logo e textos do cliente que está conectando, inclusive em "vai poder", na nota
     da senha e no erro ("Volte ao ChatGPT…").
   - **Logos:** os marcadores tracejados são do ChatGPT e do Codex. Só com arquivo oficial da OpenAI (decisão
     #20); sem ele, usar um quadro neutro com a inicial.

#### Critérios de aceite

1. ChatGPT conecta, consulta, prepara e abre um caso, com confirmação antes de gravar.
2. O mesmo no Codex, pela CLI e pela extensão.
3. A mesma pessoa com Claude, Claude Code, ChatGPT e Codex: quatro conexões; desconectar uma não afeta as
   outras.
4. Caso aberto por cada um traz o nome certo na linha de origem.
5. Claude e Claude Code continuam conectando e renovando o acesso depois do item 1 de "O que muda".
6. Sheet sem nenhuma conexão, com uma e com quatro; passos abertos; tema escuro; 390 px sem rolagem lateral.
7. Endereço parecido (`https://chatgpt.com.exemplo.com/...`, `/callback/../x`, com query) é recusado.

#### Perguntas em aberto

A 1, a 3 e a 4 viraram P5, P6 e P7 em "Perguntas do Claude Code".

1. **(PO)** Qual plano do ChatGPT a squad usa? A documentação diverge: a de desenvolvedores lista Plus, Pro,
   Business, Enterprise e Education; a central de ajuda fala de gravação só em Business, Enterprise e Edu,
   e no Business só administradores ligam o modo desenvolvedor.
2. **(dev, respondida na Fase 0)** Qual endereço e qual `client_name` o Codex registra no DCR sem configuração prévia? A
   documentação não diz. Capturar do registro real na Fase 0.
3. **(PO, com a Squad IA)** O Brainiac aceita ChatGPT e Codex? O Client ID `brainiac-claude-ai` é do Claude.
   Até confirmar, os passos do Brainiac ficam só para o Claude, com o aviso que está no protótipo.
4. **(dev)** Conferir no ChatGPT real os nomes do menu nos passos: a documentação mudou de lugar mais de uma
   vez.

#### Plano de implementação

1. **Login e tipos:** itens 1 a 4.
2. **Telas e documentação:** item 5, README e status.

Publicar as duas partes juntas: sem a Parte 2, quem conectar pelo ChatGPT ou pelo Codex não vê a conexão nem
consegue desconectar pelo Softflow.

### Especificação da mudança de 2026-12-16: editar caso e anotar

> Especificação do chat de planejamento (2026-12-16), implementada na mesma data. Decisões #34 a #41
> em [`decisoes.md`](decisoes.md). Ferramentas do MCP, instruções do servidor e textos da autorização
> e do modal; sem protótipo. O que a implementação decidiu de diferente está no "Andamento".

#### Problema

O conector abre e consulta casos, mas não altera. Para corrigir a descrição, trocar a sprint ou o dev,
mudar o status ou registrar uma anotação num caso existente, a pessoa sai do chat e vai à tela.

#### Ferramentas

| Ferramenta | Permissão | Anotações do MCP |
|------------|-----------|------------------|
| `softflow_preparar_edicao` | `edit-case` | `readOnlyHint: true` (só grava a prévia) |
| `softflow_editar_caso` (`codigo_previa`) | `edit-case` | `readOnlyHint: false`, `destructiveHint: true` (substitui valores), `idempotentHint: true` |
| `softflow_anotar_caso` (`registro`, `texto`) | `list-case` | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false` |

##### 1. `softflow_preparar_edicao`

`registro` é obrigatório. O resto é opcional: **campo ausente não muda**.

| Campo | Vai no PATCH como | Vazio |
|-------|-------------------|-------|
| `resumo` | `DescricaoResumo` | recusa |
| `descricao` | `DescricaoCompleta` (`\r\n`) | recusa |
| `informacoes_adicionais` | `InformacoesAdicionais` | limpa |
| `projeto_id` | `Cronograma_id` | recusa |
| `versao` (sequência ou texto, do produto do caso) | `VersaoProduto` (texto) | recusa |
| `modulo` (do produto do caso) | `Modulo` | limpa |
| `importancia`, `categoria_id`, `origem_id` | `Prioridade`, `Categoria`, `Id_Origem` | recusa |
| `nao_planejado` | `NaoPlanejado` (`1`/`0`) | não se aplica |
| `dev_id`, `relator_id` | `AtribuidoPara`, `Relator` | recusa |
| `qa_id` | `atribuido_qa` | `"0"` tira o QA, como a tela |
| `status` (nome ou id de status de caso) | `status` | recusa |
| `status_analise` (nome ou id; só em report) | `report_analise_status` e campos ligados | recusa |
| `anotacao` | não vai no PATCH; ver "Gravação" | ignora |

Regras:

1. Lê o caso (`GET /projeto-memoria/{id}`) e para com mensagem clara se não existir ou estiver
   bloqueado (`isCasoBloqueado`).
2. Resolve nomes com os mesmos catálogos da abertura. Valor inválido vira "Falta resolver" e bloqueia
   a gravação, como em `softflow_preparar_caso`.
3. **Só entra na prévia e no PATCH o que muda de fato.** Campo com o valor atual é listado em "Já
   estava assim". Se nada muda, não gera código. Se só veio `anotacao`, orienta a usar
   `softflow_anotar_caso`.
4. **Textos substituem o texto inteiro.** A prévia mostra o texto novo completo e, em "Linhas que
   saem", as linhas do texto atual que não estão no novo (até 30, depois "+n linhas"), para perda
   acidental aparecer antes do ok.
5. Se as informações adicionais atuais têm a linha "Aberto pelo Claude (conector Softflow) por …" (decisão
   #8) e o texto novo não tem, a linha é recolocada no fim.
6. A prévia grava em `claude_previas_caso` com `tipo = 'edicao'` e código `pe_...` (15 minutos): o
   PATCH montado, a anotação e o **valor anterior** de cada campo que muda. A coluna `tipo` é texto sem
   restrição, então **não há migração**; só o tipo de `insertPrevia` muda.

Formato da prévia:

```text
Prévia da edição do caso 104203 (código pe_..., vale 15 minutos). Nada foi alterado ainda.
<resumo atual> · <link>

- Projeto: Squad XP 2026 - 12.01 (3300) → Squad XP 2026 - 12.02 (3301)
- Dev atribuído: Maria (1001) → João (1002)
- Status: Aberto (1) → Suspenso (10)

Anotação que será adicionada:
<texto>
```

Mudança que veio de regra de report, e não do pedido, leva `[automático]` no fim da linha.

##### 2. Reports (decisão #39)

Na tela, o resultado sai de duas funções puras, nesta ordem: `computeCasoEditSync` (o que o formulário
ajusta ao mudar um campo) e `computeCasoEditSave` (o que vai no PATCH). O conector chama **as duas, na
mesma ordem**, a partir do valor atual. Chamar só a segunda dá resultado diferente: um report com análise
20 que vai para o caso 8 ficaria com a análise em 20, e na tela vai para 21.

| Pedido | O que muda junto |
|--------|------------------|
| Versão normal | caso 1, análise 20 e conclusão da análise agora (se ainda não era 20) |
| Versão BACKLOG | caso 1, análise 22 e conclusão da análise agora (se ainda não era 22) |
| Versão com BUG ou MELHORIA | nada |
| Caso 8 (Requisito Incompleto) ou análise 21 | o outro status acompanha, dev 631, conclusão da análise limpa |
| Caso 10 (Suspenso) ou análise 23 | o outro status acompanha, conclusão da análise agora |
| Análise 20 ou 22 com caso em 8 ou 10 | caso 1 |
| Sair do caso 8 pelo status do caso (para 1, 3, 9 ou 10) | análise limpa (`"0"`), inclusive ao ir para 10 |
| Outros status de caso | análise não muda |

Tabela conferida em 2026-12-16 rodando as duas funções da tela com reports em análise 20, 21, 23 e sem
análise. Se a tabela e o código divergirem, vale o código.

- O PATCH leva os campos de report que a tela mandaria, com `report_analise_usuario_id` = a pessoa
  conectada.
- **A data limite não é limpa** ao ir para Requisito Incompleto (decisão #1 de
  [`reports/`](../reports/decisoes.md)); o conector nunca manda `report_data_limite`.
- **Análise 26 (Duplicado) é recusada**, com o link para fazer na tela.
- Ir para Requisito Incompleto sem `anotacao` não bloqueia, mas a prévia avisa: "Sem anotação
  explicando o que falta". Ela também lembra que abrir a ocorrência para os clientes é na tela.
- Pedido com `dev_id` diferente de 631 junto com caso 8 ou análise 21 vira "Falta resolver" (a regra
  trocaria o dev pedido).
- `softflow_buscar_opcoes` ganha o tipo `status_analise` (o catálogo `/auxiliar/status` de `REPORT`;
  `listarStatus` já aceita).
- Em caso que não é report, `status_analise` vira "Falta resolver" e nenhum campo `report_*` é enviado.

##### 3. `softflow_editar_caso`

1. Aceita só prévia `edicao` da própria conexão, sem pendência e dentro dos 15 minutos. Código de
   caso ou de lote: responde qual ferramenta usar (e `softflow_abrir_caso`/`softflow_abrir_casos` fazem o
   mesmo com `pe_`).
2. Reserva a prévia (`reservarPreviaParaAbertura`) para duas chamadas simultâneas não gravarem duas
   vezes.
3. Lê o caso de novo. Caso bloqueado: recusa. Se um campo que vai mudar **não tem mais o valor
   anterior** da prévia, recusa, diz qual campo mudou e para qual valor, e pede prévia nova. Se todos já
   têm o valor novo (a chamada anterior gravou e a resposta se perdeu), trata como gravado.
4. `PATCH /projeto-casos/{id}` só com os campos da prévia.
5. Se houver anotação, `POST /projeto-casos-anotacoes`. Grava na prévia o que já foi feito: se a
   edição passou e a anotação falhou, a resposta diz isso, e chamar com o mesmo código **só tenta a
   anotação**, mesmo com a prévia vencida.
6. Repetir um código concluído devolve o mesmo resultado, sem gravar.
7. Resposta: o que mudou, se a anotação entrou e o link. Recusa do legado volta como mensagem e libera
   a prévia.
8. Log como na abertura: registro, conexão, pessoa e **nomes** dos campos, nunca os textos.

Efeito que a tela já tem e o conector mantém: report que vai para Concluído (9) manda a DM no Discord ao
relator e ao responsável pelo feedback; a prévia avisa. A DM leva a última anotação lida **antes** do
PATCH, então, quando a edição traz anotação, é o texto dela que vai na DM. Trocar o dev numa edição não manda DM.

##### 4. `softflow_anotar_caso`

- Confere se o caso existe (caso bloqueado aceita), normaliza as quebras para `\r\n` e grava com
  `POST /projeto-casos-anotacoes` `{ registro, anotacoes }`. O autor é a pessoa conectada, pelo token.
- Texto vazio é recusado. Tamanho não é validado: a recusa do legado volta como mensagem (decisão #15).
- **Contra duplicar por repetição:** se a anotação mais recente do caso tem o mesmo texto e menos de 10
  minutos, não grava de novo e responde que ela já está lá.
- Editar e excluir anotação ficam na tela.

##### 5. Textos que mudam

- **`INSTRUCOES`**, acrescentar:

  ```text
  Para editar um caso ou report: 1) leia-o com softflow_consultar_caso; 2) chame softflow_preparar_edicao só com os campos que mudam; 3) mostre a prévia (de → para) e pergunte se pode gravar; 4) só com a confirmação, chame softflow_editar_caso. Descrição e informações adicionais substituem o texto inteiro: parta do texto atual.
  Para registrar uma anotação, use softflow_anotar_caso quando a pessoa pedir. Se o texto for seu, mostre antes de gravar. Para editar e anotar juntos, mande a anotação em softflow_preparar_edicao.
  ```

- **`softflow_eu`**: linha "Pode editar casos: sim/não".
- **Tela de autorização** (`permissoes-lista.tsx`): em "O Claude vai poder" entram "Editar casos e
  reports em seu nome, depois que você confirmar no chat" (riscado sem `edit-case`) e "Anotar em casos
  quando você pedir" (riscado sem `list-case`). Em "Não vai poder", "Editar, mudar status ou excluir
  casos" vira "Excluir casos". O aviso amarelo lista só o que o perfil não permite.
- **Modal "Conexão com o Claude"** (`secao-softflow.tsx`): "Pode abrir casos: Sim · Editar: Sim".
- `podeEditarCaso` e `podeAnotar` saem dos mesmos lugares que `podeAbrirCaso` (`app/oauth/autorizar/page.tsx`
  e `GET /api/db/claude-conexao`).

#### Arquivos

| Arquivo | Mudança |
|---------|---------|
| `lib/casos/atualizar-caso.ts` (novo) | PATCH + DM de report concluído, tirados de `app/api/projeto-casos/[id]/route.ts`, que passa a usar a função (como `criar-caso.ts`) |
| `lib/casos/criar-anotacao.ts` (novo) | POST da anotação, usado pela rota e pelo conector |
| `lib/casos/edicao/` (novo) | `compute-caso-edit-sync.ts`, `compute-caso-edit-save.ts`, `edit-snapshot.ts` e as funções puras de `report-analise-modal/utils.ts`; os caminhos antigos viram ponte (decisão #4 de [`casos/`](../casos/decisoes.md)) |
| `lib/conector-claude/mcp/edicao.ts` (novo) | preparar e gravar a edição |
| `lib/conector-claude/mcp/anotacao.ts` (novo) | anotar |
| `lib/conector-claude/mcp/{servidor,catalogos,caso,lote}.ts`, `lib/db/claude-conector.ts` | registro das ferramentas, `status_analise`, recusa de código de outro tipo, `tipo: 'edicao'` |

O PATCH parcial já é usado: o Kanban do Painel manda só `{ status }` e a aba Produção só os campos dela.

#### Critérios de aceite

1. Trocar só o projeto: a prévia tem uma linha, o PATCH tem só `Cronograma_id`, e o resto do caso fica igual.
2. Descrição nova sem um trecho da atual: o trecho aparece em "Linhas que saem".
3. Alguém muda o dev na tela depois da prévia que troca o dev: a gravação é recusada e diz o valor atual.
   Se mudou outro campo, grava.
4. Duas chamadas simultâneas com o mesmo código: um PATCH e uma anotação.
5. Edição gravada e anotação com erro: a segunda chamada grava só a anotação.
6. Cada linha da tabela de reports dá o mesmo PATCH de report que a tela, a partir do mesmo report.
7. Sem `edit-case`: preparar e editar são recusados; anotar funciona com `list-case`.
8. Caso bloqueado: edição recusada, anotação aceita.
9. A mesma anotação enviada duas vezes seguidas fica uma vez no caso.
10. Report com data limite marcado como Requisito Incompleto pela listagem, pela edição (inclusive com a
    análise já em 21) e pelo conector: a data limite continua a mesma.
11. Na aba Histórico, a alteração aparece no nome da pessoa conectada.

#### Fora do escopo

- Trocar produto; flags Liberação, Entregue e Atualização Automática; tempos e produção.
- Marcar duplicado, abrir ocorrência, excluir caso, editar ou excluir anotação.
- Editar vários casos numa prévia só.

#### Perguntas em aberto

1. ~~**(PO)** As conexões atuais ganham a edição sem reconectar?~~ Respondida (2026-12-16): sim,
   avisando a squad ao publicar (decisão #41).
2. ~~**(PO)** Levar um report para Requisito Incompleto limpa a data limite?~~ Respondida (2026-12-16):
   **não**, em nenhum caminho (decisão #1 de [`reports/`](../reports/decisoes.md)). Correção na Parte 1.
3. **(dev)** O `PATCH` do legado aceita `NaoPlanejado` e `atribuido_qa: 0` sozinhos, sem os outros campos?
   Conferir na API de dev na Parte 3.

#### Plano de implementação

Um commit por parte, na `dev`, escopo `(conector-claude)` (a Parte 1 usa `(reports)`):

1. **Correção em Reports, antes do resto:** parar de limpar a data limite ao marcar Requisito Incompleto
   (decisão #1 de [`reports/`](../reports/decisoes.md)). Pode ser publicada sozinha. Critério 10 (menos o
   conector). Pontos no código:
   - `components/reports/hooks/use-report-acoes.tsx`, `executarMarcarIncompleto`: tirar
     `report_data_limite: null`. É o que a listagem usa.
   - `components/casos/edicao/save/compute-caso-edit-save.ts`: o ramo `usuarioSelecionouCaso8` (caso vai
     para 8 com a análise já em 21) devolve `reportFields: { dataLimite: null }`; passa a `undefined`,
     mantendo o dev 631. Remover também `deveLimparDataLimite`, calculado e não usado.
   - `components/caso-resumo-modal/caso-resumo-status-actions.tsx`, `buildStatusPayload`: tirar o
     `report_data_limite: null`. Os botões que usam essa função estão comentados; é para não voltar.
   - Não mexer em `report-edit-rodape-acoes.tsx`: "Concluir requisito pendente" calcula prazo novo.

   Efeitos a conferir: o report incompleto passa a contar o prazo na listagem (pode aparecer em
   "Vencidos" em vez de "Sem prazo"); os que já perderam a data continuam sem ela.
2. **Base compartilhada:** `atualizar-caso.ts`, `criar-anotacao.ts` e `lib/casos/edicao/`, sem mudar
   comportamento. Conferir na tela: salvar caso, salvar report com mudança de status, anotar.
3. **Anotação e edição de caso:** as três ferramentas para casos comuns, instruções e `softflow_eu`.
   Critérios 1 a 5, 7 a 9 e 11.
4. **Reports no conector:** `status_analise` e as regras da tabela. Critérios 6 e 10.
5. **Telas e documentação:** textos da autorização e do modal; README no formato padrão; status; avisar
   o usuário para atualizar a skill `xp-planejar` no Brainiac (passo 7: edição e anotação).

### Especificação da mudança de 2026-11-25: casos em lote, busca de casos e agenda do dev

> Especificação do chat de planejamento (2026-11-25), implementada na mesma data. Decisões #27 a #33
> em [`decisoes.md`](decisoes.md) (a #33 veio da P4). Só ferramentas do MCP e instruções do servidor: **nenhuma tela muda**,
> então não há protótipo.

#### Problema

1. **Funcionalidade grande vira vários casos, um por um.** No planejamento, uma funcionalidade maior
   é dividida em casos menores. Hoje o Claude prepara e abre cada caso separado: uma prévia e uma
   confirmação por caso, sem ligação entre eles no Softflow e sem ordem garantida na listagem.
2. **Não dá para pesquisar casos pelo Claude.** Só existe a consulta pelo número. Perguntas como
   "em quais casos foi implementado o status ErroDeSincronização no Vendas 360?" ficam sem
   resposta. A API Soft Flow (`GET /projeto-memoria`) filtra texto só pelo **resumo** do caso
   (`descricao_resumo`); o detalhe do que foi implementado costuma estar na descrição, nas anotações
   e, para os casos documentados, nas notas de caso do Brainiac
   (`engenharia/setores/<squad>/<produto>/casos/<registro>.md`).
3. **O dev não vê a agenda pelo Claude.** No Claude Code, o dev precisa saber o que fazer agora
   sem abrir o Painel do desenvolvedor (`/painel`). A agenda do Painel é por sprint
   (`GET /auxiliar/agenda-dev`: produtos priorizados com contagens) e os cards vêm de
   `GET /projeto-memoria` por status ([`painel-desenvolvedor/`](../painel-desenvolvedor/README.md)).

#### 1. Casos em lote: `softflow_preparar_casos` e `softflow_abrir_casos` (decisões #27 a #29)

**`softflow_preparar_casos`** (`create-case`; somente leitura, só grava a prévia):

| Campo | Obrigatório | O que é |
|-------|-------------|---------|
| `pai` | sim | `{ "registro": <n> }` para usar um caso que já existe, ou `{ "novo": { resumo, descricao, informacoes_adicionais? } }` para abrir um caso pai junto |
| `comum` | sim | campos iguais para todos: `produto_id`, `versao`, `projeto_id`, `dev_id` e, opcionais, `qa_id`, `modulo`, `importancia`, `categoria_id`, `origem_id`, `relator_id`, `nao_planejado` (mesmos padrões do `softflow_preparar_caso`) |
| `titulo_base` | sim | início do título comum às partes (ex.: `Vendas 360 — Status ErroDeSincronização`) |
| `casos` | sim | de 2 a 15 itens, **na ordem de execução**: `{ titulo, descricao, informacoes_adicionais?, dev_id?, qa_id?, modulo?, importancia?, nao_planejado? }`; os opcionais sobrepõem `comum` só naquele caso |

- **Título de cada parte** (decisão #28): `<titulo_base> — PARTE <n>/<N> — <titulo>`, com `n` e `N`
  com zero à esquerda quando o lote tiver 10 ou mais casos (`PARTE 01/12`), para a ordenação por
  título da listagem seguir a ordem do lote. O título do caso pai novo é o `titulo_base` (sem parte).
  Se o título montado passar do limite do legado (decisão #15: não validamos tamanho), a mensagem
  do legado volta como hoje.
- **Caso pai** (decisão #27): o novo usa os campos de `comum` e a descrição informada, e ganha no fim
  a lista das partes (`PARTE 1/3 — <titulo>`), sem os números dos casos, porque o pai é aberto antes
  delas e o conector não edita texto (decisão #2); os números ficam nas relações. Pai existente:
  conferido com `GET /projeto-memoria/{registro}` (precisa existir e a pessoa precisa ter
  `list-case`); o título e a descrição dele não mudam.
- **Prévia**: uma só, com o código `pl_...` (15 minutos, uso único), a tabela dos campos comuns, o
  caso pai (novo ou existente, com resumo) e uma linha por parte (título final, dev, QA e o que foi
  sobreposto), mais "Falta resolver" por parte. Uma pendência em qualquer parte bloqueia o lote
  inteiro. Grava em `claude_previas_caso` com `payload` do lote (coluna `tipo`: `'caso'` | `'lote'`,
  default `'caso'`).

**`softflow_abrir_casos`** (`codigo_previa`; escreve, idempotente):

1. Abre o caso pai, se for novo.
2. Abre as partes **na ordem**, uma por vez, pelo mesmo `lib/casos/criar-caso.ts` (DM do Discord só
   para não planejado, como hoje).
3. Cria a relação de cada parte com o pai: `tipo_relacao 2` ("É FILHO DE") com `caso_relacionado =
   pai` (mesmo `POST /projeto-casos-relacoes` da aba Relações).
4. Grava cada número na prévia assim que é criado. Se algo falhar no meio, a resposta lista o que
   foi aberto e o erro; chamar de novo com o mesmo código **continua de onde parou** (não abre de novo
   o que já foi aberto). Depois de completo, repetir devolve o mesmo resultado (decisão #29).
5. Resposta: o pai e cada parte com número, título e link, e as relações criadas.

A linha de origem (decisão #8) vai em todos, com "(lote de <N> casos, pai <registro>)".

#### 2. Busca de casos: `softflow_buscar_casos` (decisões #30 e #31)

`list-case`; somente leitura. Mesmos filtros da tela de Casos (`components/casos/filtros/casos-filtros-mappers.ts`):

| Campo | Vai para o legado como |
|-------|------------------------|
| `texto` | `descricao_resumo` (o legado busca só no resumo) |
| `produto_id`, `versao` | `produto_id`, `versao_produto` (texto da versão, como a tela) |
| `status` (lista de nomes ou ids) | `status_id[]` |
| `modulo`, `projeto_id`, `setor`, `tipo` (`CASO`/`REPORT`) | `modulo`, `projeto_id`, `setor`, `tipo_abertura` |
| `dev_id`, `qa_id`, `relator_id` | `usuario_dev_id`, `usuario_qa_id`, `usuario_abertura_id` |
| `aberto_de`, `aberto_ate`, `producao_de`, `producao_ate` (AAAA-MM-DD) | `data_abertura_inicio/final`, `data_producao_inicio/fim` |
| `nao_planejado` | `nao_planejado` |
| `pagina` | página (20 por página). **Na implementação virou `cursor`**: o legado ignora `page` e só pagina por `cursor` (conferido na Parte 1); o cursor da ferramenta leva o do legado e o número da página |

- Pelo menos um filtro é obrigatório (sem filtro, a ferramenta recusa e pede um).
- Resposta: "<total> casos (página <p> de <n>)" e uma linha por caso: número, resumo, produto e
  versão, status, dev, data de abertura e link. Ordem do legado (a mesma da tela).
- **Busca no conteúdo** (decisão #31): as `INSTRUCOES` e a descrição da ferramenta orientam o
  Claude a, quando a pergunta for sobre o que foi implementado (e não só sobre o título):
  1. buscar no Brainiac (`brainiac_search`, cofre `engenharia`, produto do caso) as notas de caso e as
     especificações sobre o tema, que trazem o número do caso;
  2. buscar no Softflow pelo `texto` com variações do termo (o resumo costuma ter o nome da tela ou
     do status) e filtros de produto e período;
  3. juntar os números, abrir os mais prováveis com `softflow_consultar_caso` (no máximo 10) para
     confirmar na descrição e nas anotações, e dizer quais confirmou e quais são só candidatos.
  Sem o Brainiac na conversa, faz só os passos 2 e 3 e avisa que a busca ficou só no resumo.

#### 3. Agenda do dev: `softflow_agenda` (decisão #32)

Somente leitura. Entrada: `pessoa_id?` (padrão: a pessoa conectada) e `projeto_id?` (padrão: a
sprint do setor cujo período inclui hoje, a mesma regra do `softflow_eu`).

- **Permissão:** a própria agenda exige só a conexão; a de outra pessoa exige `audit-all-users`
  (a do "Ver como" do Painel; decisão #33, que revogou o `list-painel-dev` da #32).
- **Dados:** `GET /auxiliar/agenda-dev` (produtos priorizados, na `ordem` da agenda, com as contagens)
  e, para cada produto da agenda, `GET /projeto-memoria` com `usuario_dev_id`, `produto_id`,
  `versao_produto`, `projeto_id` e status abertos (`1`, `2`) e retornos (`4`), como as colunas do
  Painel. Até 10 casos por produto e por status; o resto vira "+<n> no Painel".
- **Resposta**, nesta ordem:
  1. cabeçalho: pessoa, sprint (nome e período) e totais (abertos, retornos, corrigidos, resolvidos);
  2. **Em andamento**: o caso iniciado de cada produto marcado com `tem_caso_iniciado` (ver pergunta 2);
  3. **Retornos** (vêm antes: o QA devolveu), por produto na ordem da agenda;
  4. **Abertos**, por produto na ordem da agenda e, dentro do produto, por importância e número;
  5. uma linha com corrigidos e resolvidos por produto (só contagem) e o link do Painel.
  Cada caso: número, resumo, versão, status, importância e link.
- A descrição da ferramenta diz: "o que fazer agora"; para o detalhe de um caso, `softflow_consultar_caso`.

#### 4. Instruções do servidor (`INSTRUCOES`)

Acrescentar, sem mexer no que existe:

```text
Funcionalidade dividida em vários casos: use softflow_preparar_casos com um caso pai (novo ou
existente) e as partes na ordem de execução; mostre a prévia do lote inteiro e só abra com o ok.
Para pesquisar casos pelo conteúdo, combine o Brainiac (notas de caso e especificações) com
softflow_buscar_casos e confirme os candidatos com softflow_consultar_caso.
Para "o que eu tenho para fazer hoje", use softflow_agenda.
```

#### Fora do escopo

- Busca no texto completo pelo próprio Softflow (índice no Postgres): fica para depois, se a busca
  combinada não bastar (decisão #31).
- Mudar status, iniciar ou finalizar caso pela agenda (decisão #2 continua).
- Editar o caso pai depois do lote (por exemplo, acrescentar os números das partes na descrição).

#### Perguntas em aberto

1. **(dev)** Ao criar "É FILHO DE" na parte, o legado cria sozinho o inverso ("É PAI DE") no pai, como
   parece pela aba Relações? Se não, `softflow_abrir_casos` cria os dois. **Respondida na Parte 3**
   (2026-11-25, API de dev): **não**. Um "É FILHO DE" de 104140 para 104141 deixou o 104141 sem
   relação (a relação de teste foi apagada). `softflow_abrir_casos` cria as duas: "É FILHO DE" na parte
   e "É PAI DE" (`tipo_relacao 1`) no pai.
2. ~~**(dev)** Como saber **qual** caso está em andamento?~~ Respondida na Fase 0 (2026-11-25): pelo
   `caso.tempos.status_tempo === "INICIADO"` de cada caso do `projeto-memoria`, o mesmo campo com que o
   Painel destaca o card e põe os iniciados primeiro (`painel-kanban-map.ts`). "Em andamento" lista os
   casos abertos ou em retorno com esse valor.
3. ~~**(dev)** O `GET /projeto-memoria` aceita ordenação?~~ Respondida na Fase 0 (2026-11-25): aceita
   `sort_by` (`numero_caso`, `prioridade`, `produto_nome`, `data_conclusao_dev`, `tempo_estimado`) e
   `sort_order` (`ASC`/`DESC`), um campo por vez (`projeto-memoria-sort.ts`). A agenda busca com
   `sort_by=prioridade&sort_order=DESC` e desempata por número no servidor.
4. ~~**(dev)** O filtro `descricao_resumo` do legado é "contém", sem diferença de maiúsculas e acentos?~~
   Respondida na Parte 1 (2026-11-25, API de dev): sim. `sincroniza` e `SINCRONIZA` acham
   "Sincronização" (853 casos) e `sincronizacao` acha "Sincronização" (489). A descrição da ferramenta
   diz isso, e o Claude não precisa tentar variações de acento ou caixa, só de palavras.

#### Plano de implementação

Um commit por parte, na `dev`, escopo `(conector-claude)`:

1. **Busca:** `softflow_buscar_casos` reaproveitando o mapeamento de filtros da tela (extrair o
   pedaço puro de `casos-filtros-mappers.ts` para `lib/casos/` se precisar), descrição e `INSTRUCOES`.
   Conferir com o cliente MCP do SDK: por texto, por produto e período, sem filtro (recusa), paginação.
2. **Agenda:** `softflow_agenda` com a regra da sprint atual, permissão para outra pessoa e as seções.
   Conferir com um dev com casos em vários produtos e com um sem agenda (mensagem clara).
3. **Lote:** coluna `tipo` em `claude_previas_caso` (migração), `softflow_preparar_casos` e
   `softflow_abrir_casos` com pai novo e existente, numeração das partes, relações e retomada. Conferir
   na API de dev: lote de 3 com pai novo, lote de 10+ (zeros à esquerda), falha no meio e retomada.
4. Ao concluir: integrar esta seção ao README no formato padrão, mover o item no status e atualizar
   o passo 7 da skill `xp-planejar` (avisar o usuário: a skill mora no Brainiac).

### Especificação da mudança de 2026-11-25: consulta completa do caso e Claude Code

> Especificação do chat de planejamento (2026-11-25), implementada na mesma data. Decisões #22 a #25 em
> [`decisoes.md`](decisoes.md); protótipo em
> [`prototipo/modal-duas-colunas.html`](prototipo/modal-duas-colunas.html)
> (`?c=sem-conexao-code` e `?c=conectado-dois`), capturas `12`, `14` e `15`.

#### Problema

1. **A consulta não traz o que o dev precisa.** `softflow_consultar_caso` (`consultarCaso` em
   `lib/conector-claude/mcp/caso.ts`) devolve só cabeçalho e resumo. Faltam a **descrição completa**
   e os outros textos, as **anotações**, os **clientes** e as **relações** do caso, que a tela de edição
   mostra nas abas. O `GET /projeto-memoria/{id}` que a consulta já chama devolve tudo isso em
   `caso.textos`, `caso.anotacoes`, `caso.clientes` e `caso.relacoes` (`interfaces/projeto-memoria.ts`);
   a consulta só não formata.
2. **O Claude Code não consegue conectar.** A squad passou a usar o conector também com devs no
   Claude Code. Ao entrar, ele responde *"This service doesn't accept sign-ins from Claude Code"*: o
   Claude Code se registra (DCR) com `redirect_uri` `http://localhost:<porta>/callback`, e o
   `register` e a autorização só aceitam os dois endereços do Claude na web (decisão #4,
   `isRedirectUriPermitida` em `lib/conector-claude/config.ts`).
3. **Uma conexão por pessoa derrubaria a outra.** Com a decisão #11, quem conecta o Claude Code
   revoga a conexão do Claude no app (`motivo_revogacao = 'reconectou'`), e vice-versa.

#### O que muda

1. **`softflow_consultar_caso` completo** (decisão #22). Mantém as linhas de hoje e acrescenta
   seções em Markdown, nesta ordem, cada uma só se tiver conteúdo:
   - `## Descrição` (`textos.descricao_completa`), `## Passos para reproduzir`
     (`textos.passos_para_reproduzir`), `## Informações adicionais` (`textos.informacoes_adicionais`),
     `## História` (`textos.historia`). Texto como veio do legado, convertendo `\r\n` em `\n`.
   - `## Anotações (<n>)`: uma por item, da mais recente para a mais antiga,
     `- <dd/MM/yyyy HH:mm> · <usuario>: <anotacoes>`. Acima de 30, mostra as 30 mais recentes e a linha
     "+<n> anotações antigas no Softflow".
   - `## Clientes (<n>)`: `- <cliente_nome ou "Cliente <cliente>"> (código <cliente>) · incidente
     <incidente> · <dd/MM/yyyy>`.
   - `## Relações (<n>)`: `- <tipo_relacao_nome> do caso <caso_relacionado>: <descricao_resumo>`
     e o link do caso relacionado. Se `caso.relacoes` não vier no `projeto-memoria`, buscar em
     `GET /projeto-casos-relacoes?registro=<id>` (a mesma rota da aba Relações).
   - `## Anexos (<n>)`: nome, tamanho e data de cada anexo do caso, a partir de
     `GET /api/db/casos/[registro]/anexos` (reaproveitar a função de `lib/` por trás dessa rota), com o
     link de download assinado que ela já gera. Só com `list-case-attachment`; sem a permissão, a
     seção diz "Seu perfil não permite ver os anexos". O link vence no mesmo prazo da tela; a seção
     avisa isso numa linha.
   - Parâmetro novo opcional `secoes` (lista de `descricao`, `anotacoes`, `clientes`, `relacoes`,
     `anexos`; padrão: todas), para o Claude pedir só parte quando o caso for grande.
   - A descrição da ferramenta passa a dizer que ela traz o caso completo e serve para implementar,
     testar ou revisar.

2. **Claude Code aceito no login** (decisão #24):
   - `isRedirectUriPermitida` aceita, além dos dois endereços do Claude, endereços **loopback**
     (RFC 8252): esquema `http`, host `localhost` ou `127.0.0.1`, **qualquer porta**, caminho exato
     `/callback`, sem query nem fragmento. Comparação exata no resto (`http://localhost:53214/callback`
     sim; `http://localhost.evil.com/callback`, `https://localhost/callback` ou
     `http://localhost:53214/cb` não).
   - No `register` e na autorização a regra é a mesma. PKCE S256 continua obrigatório (é o que
     protege o loopback).
   - A tela `/oauth/autorizar` mostra o nome do cliente: **Conectar o Claude Code ao Softflow**
     quando o `redirect_uri` é loopback, e o título de hoje no resto. O passo de digitar a senha não
     muda.
   - `GET /.well-known/oauth-authorization-server` não muda (já anuncia DCR e PKCE).

3. **Uma conexão ativa por pessoa e por tipo de cliente** (decisão #25), revoga a #11:
   - coluna nova `tipo_cliente` em `claude_conexoes` (`'claude'` | `'claude-code'`), preenchida na
     autorização a partir do `redirect_uri` (loopback = `claude-code`). Migração com default
     `'claude'` para as conexões existentes;
   - conectar de novo revoga só a conexão ativa **do mesmo tipo** (`motivo_revogacao =
     'reconectou'`);
   - `GET /api/db/claude-conexao` passa a devolver `conexoes: [{ tipo, conectadoEm, ultimoUsoEm }]`
     (e o `podeAbrirCaso` geral); `DELETE` ganha `?tipo=` para desconectar uma só (sem `tipo`,
     todas, como hoje).

4. **Modal "Conexão com o Claude"** (decisão #25; capturas `12`, `14` e `15`):
   - **Sem conexão:** acima dos passos do Softflow, um seletor segmentado **Claude (app e web)** |
     **Claude Code** (abre em "Claude (app e web)"; lembra a última escolha em `localStorage`, com
     try/catch). Na aba Claude Code:
     1. "No terminal, rode o comando:" com o campo do comando
        `claude mcp add --transport http softflow <endereço do conector>` (copiar só com ícone)
        **dentro do próprio passo**, logo abaixo do texto, e a nota "Adicione **--scope user** para
        valer em todos os projetos.";
     2. "No Claude Code, digite **/mcp**, escolha **softflow** e **Authenticate**.";
     3. "No Softflow, digite sua senha e clique em **Permitir acesso**."
   - **O que copiar fica dentro do passo que o usa** (decisão #26): na aba Claude (app e web), o campo
     do endereço do conector sai de baixo da lista e vai para dentro do passo 2 ("Cole o endereço e
     clique em **Add**:"). Os passos são uma lista em que o item pode ter um bloco abaixo do texto,
     alinhado com o texto (não com o número).
   - **Conectado:** o quadro de hoje vira uma lista com uma linha por tipo: **Claude (app e web)** e
     **Claude Code**, cada uma com "Desde … · usado há …" (ou "Para implementar casos no terminal"
     quando não conectada), a pílula Conectado/Não conectado e, à direita, o botão **Desconectar** só
     com ícone (`Unplug`, mesmo estilo destrutivo) ou o link **Como conectar** (abre as instruções da
     aba correspondente logo abaixo da linha). A linha "Pode abrir casos: Sim/Não" sai do quadro e
     vira uma nota abaixo dele. O botão "Desconectar o Softflow" do rodapé sai.
   - A pílula do título da seção Softflow fica "Conectado" se houver pelo menos uma conexão.
   - Confirmação de desconectar: a de hoje, com o nome do cliente ("Desconectar o Claude Code?").
   - A seção Brainiac não muda. O Brainiac hoje só aceita o Claude na web (`brainiac-claude-ai`,
     callback do claude.ai); conectar o Brainiac no Claude Code é com a Squad IA, fora daqui.

5. **Instruções do servidor** (`INSTRUCOES`): uma linha nova: "Para implementar, testar ou revisar
   um caso, chame softflow_consultar_caso com o número antes de começar: ela traz descrição,
   anotações, clientes, relações e anexos."

#### Fora do escopo

- Escrever anotações, vincular clientes ou relações e mudar status pelo conector (decisão #2
  continua; avaliar numa próxima, agora que o dev usa o conector).
- Baixar o conteúdo dos anexos pelo MCP: a consulta só lista e dá o link assinado.
- Conectar o Brainiac no Claude Code.

#### Perguntas em aberto

1. ~~**(dev)** O `GET /projeto-memoria/{id}` já traz `caso.relacoes`?~~ Respondida na Fase 0
   (2026-11-25): sim. A resposta traz as chaves `anotacoes`, `relacoes` e `clientes` (conferido no
   caso 104203; é também de onde a aba Relações lê, `caso-edit-form.tsx`). A consulta faz uma
   chamada; `/projeto-casos-relacoes` fica só como reserva se a chave não vier.
2. ~~**(dev)** Validade do link assinado dos anexos~~: respondida na Fase 0 (2026-11-25):
   `SIGNED_DOWNLOAD_TTL_SEC = 300` (`lib/constants/case-attachments.ts`), 5 minutos. A seção avisa
   "Os links vencem em 5 minutos; consulte de novo para gerar outros."

#### Plano de implementação

Um commit por parte, na `dev`, escopo `(conector-claude)`:

1. **Consulta completa:** formatação das seções, `secoes`, anexos com permissão, descrição da
   ferramenta e linha nova nas `INSTRUCOES`. Conferir com o cliente MCP do SDK num caso com
   anotações, clientes, relações e anexos, e num caso vazio.
2. **Loopback e tipo de cliente:** `isRedirectUriPermitida`, coluna `tipo_cliente` e migração,
   revogação por tipo, título da tela de autorização, `GET`/`DELETE` de `claude-conexao`. Conferir os
   casos de `redirect_uri` aceitos e recusados (lista acima) e, de ponta a ponta, `claude mcp add` +
   `/mcp` → Authenticate no Claude Code, sem derrubar a conexão do Claude no app.
3. **Modal:** seletor Claude/Claude Code, lista de conexões, desconectar por tipo. Conferir desktop e
   390px nos estados das capturas.
4. Ao concluir: integrar esta seção ao README no formato padrão e mover o item no status.

### Especificação da mudança de 2026-11-25: contexto do Brainiac

> Especificação do chat de planejamento (2026-11-25), implementada na mesma data. Decisões #16 a #18 em
> [`decisoes.md`](decisoes.md) (e #19 a #21); protótipo em
> [`prototipo/modal-duas-colunas.html`](prototipo/modal-duas-colunas.html) (capturas `11` a `13`).

#### Problema

Quem conecta só o Softflow consegue abrir caso, mas o Claude dela não conhece os produtos, os
padrões da squad nem o jeito de planejar e escrever o caso. Esse contexto está no Brainiac: as notas
dos produtos e, a partir de agora, a skill **`xp-planejar`** no catálogo de skills de Engenharia
(proposta enviada em 2026-11-25, `e95ba449-2946-4520-8fdd-95c977fe2941`, aguardando revisão e
publicação). Cada pessoa usa conta pessoal do Claude (decisão #12), então não existe configuração
central que entregue isso: cada uma precisa conectar o Brainiac, e o Claude precisa saber que deve
ler a skill de lá.

#### O que muda

1. **Instruções do servidor MCP** (`INSTRUCOES` em `lib/conector-claude/mcp/servidor.ts`), decisão
   #16. Acrescentar ao texto atual, sem mexer nas três linhas que já existem:

   ```text
   Para planejar uma funcionalidade ou escrever o texto de um caso, use a skill xp-planejar do
   catálogo do Brainiac: se as ferramentas do Brainiac estiverem na conversa, leia-a com
   brainiac_skills_list (vault "engenharia", busca "xp-planejar") e brainiac_skill_read antes de
   começar, e siga o passo 7 dela para abrir o caso. Se o Brainiac não estiver conectado, avise a
   pessoa uma vez que o planejamento fica sem o contexto dos produtos e que ela pode conectá-lo
   (o endereço está no Softflow, menu do usuário → Claude). Abrir um caso já planejado não depende
   do Brainiac.
   ```

   Se a skill ainda não estiver publicada no catálogo, a busca volta vazia e o Claude segue com as
   regras deste servidor; não há erro a tratar no Softflow.

2. **`softflow_eu`** (decisão #16): depois de "Pode abrir casos: …", uma linha fixa
   `Contexto dos produtos: conecte também o Brainiac e use a skill xp-planejar do catálogo dele.`
   É o lembrete que o Claude vê mesmo quando o cliente não repassa as instruções do servidor.

3. **Modal "Conexão com o Claude" em duas colunas** (`components/conector-claude/conexao-modal/index.tsx`),
   decisões #17 e #19. Protótipo: [`prototipo/modal-duas-colunas.html`](prototipo/modal-duas-colunas.html)
   (`?c=sem-conexao` / `?c=conectado`), capturas `11`, `12` e `13`. Mesmo padrão da tela de
   autorização: coluna escura que explica, coluna clara com as informações.
   - **Tamanho:** `w-[min(96vw,880px)]`; grade `grid-cols-[320px_1fr]`; altura máxima da tela com
     rolagem dentro de cada coluna.
   - **Coluna esquerda** (`bg-primary`, textos `text-primary-foreground` e `/70`, como
     `autorizar-cabecalho.tsx`; o quadro do Brainiac usa o mesmo painel da tela de autorização):
     - logos Claude ↔ Softflow (decisão #20);
     - título "Planeje no Claude e abra o caso sem sair do chat" e o texto "O Claude usa a sua conta
       do Softflow, com as suas permissões. Nada é criado sem você confirmar a prévia no chat.";
     - lista **Com o Softflow conectado**: "Busca produto, versão, projeto e pessoas pelo nome",
       "Mostra a prévia e abre o caso depois do seu ok", "Consulta casos pelo número";
     - quadro com ícone `Sparkles`: "**Com o Brainiac também,** o Claude conhece os produtos, os
       padrões da squad e a skill de planejamento (xp-planejar). Sem ele, abre casos, mas planeja
       sem esse contexto."
   - **Coluna direita** (`bg-card`): título **Conexão com o Claude** e duas seções separadas por
     `border-t border-border-divider`, cada uma com ícone em círculo, nome e pílula à direita.
     - **Softflow**, pílula "Conectado"/"Não conectado" (a de hoje):
       - sem conexão: os 3 passos de hoje e **Endereço do conector** com botão de copiar **só com o
         ícone** (`aria-label="Copiar endereço do Softflow"`);
       - conectado: o quadro de hoje (Conectado desde, Último uso, Pode abrir casos).
     - **Brainiac**, pílula "Recomendado" (sempre a mesma, decisão #17):
       - Softflow sem conexão: "Adicione do mesmo jeito. Em **Advanced settings**, informe o Client
         ID. Se você já conectou o Brainiac, não precisa fazer nada." (os passos do Softflow estão
         logo acima);
       - Softflow conectado: os passos próprios, porque os do Softflow somem: 1. "No Claude, abra
         **Customize → Connectors → Add custom connector**." 2. "Cole o endereço e, em **Advanced
         settings**, informe o Client ID. Clique em **Add**." 3. "Entre com seu e-mail e senha de
         colaborador Softcom, clique em **Entrar no Brainiac** e depois em **Autorizar acesso**." e a nota "Se você já conectou o Brainiac, não precisa fazer nada.";
       - nos dois: **Endereço** e **OAuth Client ID**, um abaixo do outro, cada um com copiar só com
         ícone (`EnderecoCopiavel`, componente único para os três campos).
     - Rodapé: **Desconectar o Softflow** (só conectado, mesmo estilo de hoje) e **Fechar**.
   - **Mobile (< 768px):** tela cheia, colunas empilhadas; da coluna escura ficam logos, título,
     texto e o quadro do Brainiac (a lista some); a direita vem abaixo e tudo rola junto.
   - Carregando e erro: os de hoje, na coluna direita; a esquerda não depende de dados.
   - Sem cor nova: só tokens que o modal e a tela de autorização já usam.
   - Alternativas descartadas (A abas, B lista recolhida, C faixa): [`prototipo/modal-propostas.html`](prototipo/modal-propostas.html), captura `10`.

4. **Endereço e Client ID do Brainiac por variável** (decisões #18 e #21): `BRAINIAC_MCP_URL`
   (`https://brainiac.softcomtecnologia.com/mcp`) e `BRAINIAC_OAUTH_CLIENT_ID` (`brainiac-claude-ai`) em
   `lib/conector-claude/config.ts` (`getBrainiacConector()`), expostos pelo `GET
   /api/db/claude-conexao` como `brainiac: { endereco, clientId }`. Sem uma das variáveis, o campo
   correspondente some e o texto continua. Documentar as duas em
   [`deploy/`](../deploy/README.md#conector-do-claude-apimcp).

5. **Logos** (decisão #20): no lugar do "C", o logo oficial do Claude; no lugar do "S", o ícone do
   Softflow (`public/images/icon.png`). Vale para a tela de autorização (`autorizar-cabecalho.tsx`) e
   para o modal. O arquivo do Claude é baixado pelo dev do kit de imprensa oficial da Anthropic
   (newsroom) e salvo em `public/images/claude.svg`, sem redesenhar, recolorir nem distorcer, e
   seguindo as diretrizes de marca da Anthropic. Se o arquivo oficial não estiver disponível, fica o
   "C" de hoje.

6. **Protótipo**: o endereço antigo (`softflow.softcom.services`) do protótipo foi trocado pelo atual
   (decisão #13) neste planejamento.

#### Fora do escopo

- Detectar se a pessoa conectou o Brainiac (o Softflow não tem como saber; decisão #17).
- Instalar a skill na conta da pessoa: ela é lida do catálogo do Brainiac pelo próprio Claude.
- Publicar a `xp-planejar` no Brainiac: é revisão e publicação administrativa do Brainiac, fora deste
  repositório.

#### Perguntas em aberto

1. ~~Endereço do MCP do Brainiac~~: respondida em 2026-11-25 (`https://brainiac.softcomtecnologia.com/mcp`,
   Client ID `brainiac-claude-ai`).
2. ~~Rótulo do login do Brainiac~~: respondida em 2026-11-25 com a tela de login dele (e-mail e senha
   de colaborador Softcom, botão **Entrar no Brainiac**) e a tela seguinte, "Conectar aplicativo", com o
   botão **Autorizar acesso**; os dois entraram no passo 3.

#### Plano de implementação

Um commit, na `dev`, escopo `(conector-claude)`:

1. `BRAINIAC_MCP_URL`, `BRAINIAC_OAUTH_CLIENT_ID` e `getBrainiacConector()`; `brainiac` no `GET
   /api/db/claude-conexao` e no tipo `ClaudeConexaoStatus`.
2. `INSTRUCOES` e a linha do `softflow_eu`.
3. `public/images/claude.svg` (arquivo oficial) e os logos no `autorizar-cabecalho.tsx` e no modal.
4. Modal em duas colunas com `EnderecoCopiavel`, nos dois estados e no mobile.
5. Conferir: `npm run lint`, `npm run build`, modal nos dois estados com e sem as variáveis do
   Brainiac (desktop e 390px), tela de autorização com os logos e o texto novo do `softflow_eu` pelo
   cliente MCP do SDK.
6. Ao concluir: integrar esta seção ao README no formato padrão (O que é / Ferramentas / Como fica
   para quem usa), tirar o aviso de estado planejado e mover o item no status.

### Fase 0 — conferência do plano contra o código (2026-11-19)

Resolvido pelo código ou decidido pelo Claude Code (detalhe técnico, não muda decisão):

- **Pergunta 3 (logout):** `app/api/auth/logout/route.ts` só apaga o cookie `casos_token`; não
  chama o legado. Sair do Softflow não derruba o conector.
- **Pergunta 5 (réplicas):** `docker-compose.yml` tem `replicas: 1`. O rate limit em memória
  (mesmo padrão de `lib/api-public/rate-limit.ts`) basta; prévias e códigos ficam no Postgres de
  qualquer forma.
- **Pergunta 6 (proxy):** o Traefik roteia por `Host(...)` sem filtro de caminho, então
  `/.well-known/*` passa. Para não depender de streaming pelo Cloudflare Tunnel, o `/api/mcp` roda
  sem estado e com resposta JSON (`enableJsonResponse`), sem SSE.
- **Biblioteca:** `@modelcontextprotocol/sdk` com o transporte Web Standard (Request/Response) dentro
  do route handler, sem adaptador extra.
- **Requisitos do Claude reconfirmados** (claude.com/docs/connectors, 2026-11-19): Streamable HTTP
  em HTTPS 443; DCR aceito; CIMD só é usado se o servidor anunciar
  `client_id_metadata_document_supported`, então **não anunciamos CIMD** e fica DCR, como
  especificado; PKCE S256; `resource` do RFC 9728 igual ao endereço do MCP; token endpoint aceita
  `application/x-www-form-urlencoded`, refresh com rotação e falha como `invalid_grant`; o Claude
  renova até 5 min antes de vencer. A documentação atual só cita
  `https://claude.ai/api/mcp/auth_callback`; mantemos também o `claude.com` da decisão #4 (inofensivo).
  O Claude Code usa callback em `localhost`, que a decisão #4 deixa de fora (o conector é para o
  app do Claude). Tráfego do Claude sai de `160.79.104.0/21`.
- **Anotações das ferramentas:** consultas e `softflow_preparar_caso` com `readOnlyHint: true` (a
  prévia não muda nada visível); `softflow_abrir_caso` com `readOnlyHint: false`, para o Claude
  pedir confirmação antes de chamar.
- **Volta do login para `/oauth/autorizar`:** `getSafeInternalReturnPath` (`lib/safe-callback-url.ts`)
  decodifica o `callbackUrl` e recusa qualquer `://`, o que barra o `redirect_uri=https://claude.ai/...`
  da query. Na Parte 3, `/oauth/autorizar?` passa a ser aceito com o `://` só dentro da query; o
  resto da validação continua.
- **Refatoração (Parte 1):** `components/casos/shared/payload.ts` e `versao-combobox.ts` não têm
  `"use client"`, mas se importam mutuamente e `versao-combobox.ts` importa tipo de
  `components/ui/combobox`. Os helpers puros (payload, `extractVersaoProduto`,
  `resolveVersaoProdutoForApi`) vão para `lib/casos/`, e os arquivos de `components/` reexportam.
- **Padrões da tela conferidos:** `importancia "3"`, `categoria "4"`, `origem "4"`, relator = pessoa
  logada (`components/casos/cadastro/caso-create/index.tsx`). `POST /api/projeto-casos` aceita
  `create-report` **ou** `create-case`; o conector exige `create-case`, como a decisão #5.
- **`/auxiliar/projetos`** exige `usuario_id`: o conector usa o id da pessoa conectada.
- **Clickjacking:** `next.config.js` não tem `headers()` hoje; a Parte 3 acrescenta
  `X-Frame-Options`/`frame-ancestors` só para `/oauth/autorizar`.

## Perguntas do Claude Code

### P1 — Comportamento do `POST /auth/refresh` do legado · respondida → decisão #14

Fase: Fase 0 (2026-11-19). Contexto: perguntas em aberto 1 e 2. O código só usa o refresh em
`app/api/auth/refresh/route.ts` (troca o cookie pelo token novo) e não dá pista de validade nem de
invalidação. A decisão #7 depende disso; sem a resposta não dá para fechar a Parte 2.
Preciso saber: (a) validade do token; (b) se o refresh aceita token já expirado; (c) se o refresh
invalida o token anterior.
Opções: **A)** o refresh **não** invalida o anterior → segue a decisão #7 como está (token próprio
da conexão, renovado sob demanda; se (b) for "não", um job renova as conexões ativas antes de
vencer). **B)** o refresh invalida o anterior → conectar derrubaria a sessão do navegador; seria
preciso um endpoint de integração no legado (muda a decisão #3) ou aceitar que a pessoa seja
deslogada do navegador ao conectar.
Recomendação do Claude Code: confirmar com quem mantém a API Soft Flow (ou testar com um token de
dev) antes da Parte 2. A Parte 1 não depende disso e pode começar.

**Teste na API de dev (2026-11-19, Claude Code, com o token da sessão do navegador):**

| Passo | Resultado |
|-------|-----------|
| `GET /auth/me` com o token atual | 200 |
| `POST /auth/refresh` com o token atual | 200, `{ success, message, authorization: { type: "bearer", token } }`, sem validade na resposta |
| `GET /auth/me` com o token **antigo** depois do refresh | **401** |
| `GET /auth/me` com o token novo | 200 |
| `POST /auth/refresh` de novo com o token antigo | 401 "Não autenticado. Token de acesso necessário." |

Os tokens são opacos (não são JWT), então a validade não aparece no token nem na resposta.
Conclusão: **é o cenário B.** O refresh troca o token (o anterior morre na hora). Pegar o token da
conexão por refresh, como a decisão #7 previa, derruba a sessão do navegador, e o teste derrubou de
fato a sessão usada nele. Renovar o token **da própria conexão** por refresh continua possível: só
mata o token da conexão, que é trocado pelo novo. O que falta é um jeito de obter um **segundo**
token sem matar o do navegador. Opções revisadas:
**C)** Na tela de autorização, a pessoa digita a senha de novo e o servidor chama `POST /auth/login`
para emitir o token da conexão. A senha só passa pela rota, nunca é guardada. Muda a decisão #7 (e
acrescenta um campo de senha na tela do protótipo). Depende de o login **não** derrubar os tokens
que já existem (conferir entrando em dois navegadores ao mesmo tempo).
**D)** Pedir ao legado um endpoint que emite token de integração a partir do token da sessão. Muda a
decisão #3 e depende de outra equipe.
**E)** No "Permitir acesso", dar o token novo do refresh para a conexão e trocar o cookie do navegador
por... nada: não há como ter dois tokens só com refresh. Descartada.
Recomendação do Claude Code: C, se o login aceitar duas sessões ao mesmo tempo, porque não depende
do legado e a reautenticação é comum em telas de consentimento. Validade do token e refresh com
token expirado continuam sem resposta: com C, se o token da conexão vencer, o `401` faz o Claude
pedir reconexão, que é aceitável.

Resposta (2026-11-19, Claude Code): C. A tela de autorização pede a senha de novo e o servidor emite
o token da conexão por `POST /auth/login`. Ver decisão #14. Ainda falta conferir que o login não
derruba as outras sessões da pessoa (entrar em dois navegadores ao mesmo tempo).

### P2 — Limites de `DescricaoResumo` e `DescricaoCompleta` · respondida → decisão #15

Fase: Fase 0 (2026-11-19). Contexto: pergunta em aberto 4. O `casoCreateFormSchema`
(`components/casos/cadastro/caso-create/schema.ts`) só exige `min(1)`; não há limite no front.
Opções: **A)** informar os limites do legado e a prévia valida com eles. **B)** sem limite na
prévia; se o legado recusar, `softflow_abrir_caso` devolve o erro dele e o Claude gera nova prévia.
Recomendação do Claude Code: A, se o limite existir, porque a decisão #6 promete que o caso sai
igual à prévia. Só bloqueia a Parte 4.

Resposta (2026-11-19, Claude Code): B. A prévia não valida tamanho; se o legado recusar, `softflow_abrir_caso`
devolve o erro dele e o Claude gera uma prévia nova. Ver decisão #15.

### P3 — Endereço público do conector · respondida → decisão #13

Fase: Fase 0 (2026-11-19). Contexto: a especificação usa `https://softflow.softcom.services/api/mcp`
(e `contexto-projeto-softflow.md` e os links do Discord usam esse domínio), mas `docs/deploy/` e o
`docker-compose.yml` publicam o app em `https://softflow.hostsoftcom.cloud`. O Claude exige que o
`resource` dos metadados seja exatamente o endereço cadastrado, então só um vale como canônico.
Opções: **A)** `softflow.softcom.services` (o da especificação). **B)** `softflow.hostsoftcom.cloud`.
Em qualquer caso o valor vem de uma variável nova (`SOFTFLOW_PUBLIC_URL`), não fica fixo no código.
Recomendação do Claude Code: A, se os dois domínios chegam no mesmo serviço, porque é o domínio
que a squad já vê nos links; confirmar também que ele aceita tráfego de `160.79.104.0/21` sem WAF
bloqueando.

Resposta (2026-11-19, Claude Code): B. O endereço atual é `https://softflow.hostsoftcom.cloud`;
`softflow.softcom.services` é o antigo. Ver decisão #13.

### P4 — Permissão para ver a agenda de outra pessoa · respondida → decisão #33

Fase: Fase 0 de casos em lote, busca e agenda (2026-11-25). Contexto: a decisão #32 diz que a agenda
de outra pessoa exige `list-painel-dev`, "a mesma da tela do Painel". No código, `list-painel-dev` só
abre a tela `/painel` (`app/(dashboard)/painel/page.tsx`) e é a permissão de todo dev; ver o Painel
**de outra pessoa** ("Ver como") exige `audit-all-users` (`components/painel-kanban/index.tsx`,
`canAuditAllUsers`). Com `list-painel-dev`, qualquer dev veria pelo Claude a agenda de qualquer
colega, o que a tela não deixa.
Opções: **A)** própria agenda com `list-painel-dev` e a de outra pessoa com `audit-all-users`, como o
Painel. **B)** própria agenda só com a conexão e a de outra pessoa com `list-painel-dev`, como está na
decisão #32. **C)** própria agenda só com a conexão e a de outra pessoa com `audit-all-users`.
Recomendação do Claude Code: C, porque repete a regra do "Ver como" da tela (decisão #5: o conector
não cria regra nova) e a própria agenda não expõe nada que a pessoa não veja pelo Softflow.

Resposta (2026-11-25, Claude Code): C. A própria agenda só com a conexão; a de outra pessoa com
`audit-all-users`. Ver decisão #33.

### P5 — Plano do ChatGPT da squad · respondida → decisão #46

Fase: Fase 0 de ChatGPT e Codex (2026-12-16). Contexto: é a pergunta em aberto 1. As páginas da OpenAI
relidas na Fase 0 não dizem quais planos aceitam servidor MCP próprio com ferramentas que gravam. Se o
plano da squad não aceitar, o ChatGPT só consulta, e o critério de aceite 1 não tem como ser cumprido.
Opções: **A)** informar o plano agora e ajustar a nota do sheet a ele. **B)** implementar com a nota
genérica do protótipo ("Depende do plano do ChatGPT…") e descobrir no teste real, depois de publicar.
Recomendação do Claude Code: B, porque o plano não muda nada no login nem nos tipos, e o teste no ChatGPT
só é possível com o endereço público.

Resposta (2026-12-16, Claude Code): B. Nota genérica; o plano se confirma no teste real. Ver decisão #46.

### P6 — Brainiac no ChatGPT e no Codex · respondida → decisão #47

Fase: Fase 0 de ChatGPT e Codex (2026-12-16). Contexto: é a pergunta em aberto 3 e depende da Squad IA. O
Client ID que o Softflow mostra (`BRAINIAC_OAUTH_CLIENT_ID`) é o do Claude.
Opções: **A)** esperar a confirmação da Squad IA antes da Parte 2. **B)** publicar com os passos só do
Claude e o aviso do protótipo, e acrescentar os outros quando houver confirmação.
Recomendação do Claude Code: B, porque abrir e editar caso não depende do Brainiac e o aviso já cobre a
lacuna.

Resposta (2026-12-16, Claude Code): B. Passos só do Claude, com o aviso. Ver decisão #47.

### P7 — Passos do ChatGPT no sheet · respondida → decisão #48

Fase: Fase 0 de ChatGPT e Codex (2026-12-16). Contexto: o protótipo aprovado manda ligar o **Developer
mode** em **Settings → Security and login** e depois usar **Plugins → +**. A
[página atual da OpenAI](https://developers.openai.com/api/docs/guides/developer-mode) não fala em ligar
esse modo: manda abrir **Plugins** (`https://chatgpt.com/plugins`), clicar em **+** → **Add custom MCP
server**, informar nome, endereço e autenticação, marcar **I understand and want to continue**, escolher
**Create as a plugin** e instalar o plugin. Só uma conta do ChatGPT confirma qual vale.
Opções: **A)** seguir a página atual e conferir no ChatGPT real antes de divulgar. **B)** manter os passos
do protótipo. **C)** alguém da squad com ChatGPT confere os nomes antes da Parte 2.
Recomendação do Claude Code: A, porque é a fonte mais recente; se alguém puder conferir antes, C é melhor.

Resposta (2026-12-16, Claude Code): A. Segue a página atual da OpenAI; conferir no ChatGPT real antes de divulgar. Ver decisão #48.

## Andamento da implementação

- [x] Fase 0 (2026-11-19); P3 respondida, P1 e P2 abertas
- [x] Parte 1: refatoração sem mudança de comportamento (2026-11-19). `lib/casos/versao-produto.ts`, `lib/casos/payload.ts` (os arquivos de `components/casos/shared/` reexportam), `lib/casos/criar-caso.ts` e `lib/auxiliar/catalogos.ts`. Catálogos conferidos na tela `/casos/novo` (2026-11-19, todas as rotas `/api/auxiliar/*` do formulário com 200); abertura conferida com o caso de teste 104140 (produto Softflow, projeto 3316, `POST /api/projeto-casos` → 201). A DM só sai para caso "Não planejado" (`shouldNotifyDiscordOnCreate`, regra mantida); segundo teste com `NaoPlanejado: 1`, caso 104141 → 201, DM a conferir no Discord
- [x] Parte 2: banco e OAuth (2026-11-19). Tabelas `oauth_clientes`, `oauth_codigos`, `claude_conexoes`, `claude_previas_caso` (migração `0011_conector_claude`), metadados `.well-known`, `register`, `token`, `POST /api/oauth/autorizar` (senha → `POST /auth/login`, decisão #14), cifra em `lib/conector-claude/crypto.ts` e `withConectorPermission`. Conferido no dev server: metadados, recusa de `redirect_uri` fora da lista e de `grant_type` desconhecido. Migração aplicada no banco do `.env` em 2026-11-19 (`npm run db:apply`, as 4 tabelas conferidas); o fluxo completo (autorizar → token) é testado com a tela na Parte 3
- [x] Parte 3: tela de autorização (2026-11-19). `app/oauth/autorizar/page.tsx` (servidor valida o pedido e a sessão) + `components/conector-claude/autorizar/`, com o campo **Senha do Softflow** (decisão #14); `getSafeInternalReturnPath` aceita `/oauth/autorizar?` com `://` só na query e sem segunda decodificação; `X-Frame-Options`/`frame-ancestors` no `next.config.js`. Conferido no navegador: erro de endereço de retorno, tela com dados da pessoa, senha vazia, Cancelar (`access_denied` com `state` intacto), cabeçalhos e layout em 390px. "Permitir acesso" com senha conferido pelo usuário (2026-11-19): conexão criada com o token Soft Flow cifrado, `GET /auth/me` com o token da conexão → 200 e **a sessão do navegador continuou valendo** (o login não derruba as outras sessões; pendência da decisão #14 resolvida). O `code` real se perdeu nos redirecionamentos do claude.ai (a página de login dele descarta a query), então a troca foi testada com códigos inseridos para essa mesma conexão: PKCE errado e `redirect_uri` diferente → `invalid_grant`; código certo → tokens de 1 h com refresh e hashes gravados; refresh com rotação (o antigo passa a dar `invalid_grant`); reuso do código → `invalid_grant` e conexão revogada. O teste no Claude de verdade fica para a Parte 4
- [x] Parte 4: servidor MCP e ferramentas (2026-11-19). `app/api/mcp/route.ts` (SDK `@modelcontextprotocol/sdk`, transporte Web Standard sem estado, resposta JSON) + `lib/conector-claude/mcp/` (`servidor.ts`, `catalogos.ts`, `caso.ts`); prévias em `claude_previas_caso` com reserva atômica. Conferido com o cliente MCP do SDK contra o dev server: 401 com `WWW-Authenticate`, as 5 ferramentas, prévia com pendências recusada na abertura, linha de origem, duas aberturas simultâneas da mesma prévia criaram um caso só (104143, API de dev), repetir o código devolve o mesmo caso, consulta e 401 depois de revogar. **Falta o teste no Claude de verdade**, que precisa do endereço público (só depois de publicar)
- [x] Parte 5: menu do usuário e modal "Conexão com o Claude" (2026-11-19). `GET`/`DELETE` em `app/api/db/claude-conexao/route.ts`, `services/conector-claude/conexao.ts`, `hooks/claude-conexao/use-claude-conexao.ts`, `components/conector-claude/conexao-modal/` e o item **Claude** em `components/header/user-dropdown.tsx`. O passo 3 do "sem conexão" inclui digitar a senha (decisão #14). Conferido no navegador: pílula "Não conectado"/"Conectado", modal nos dois estados, endereço do conector, confirmação e Desconectar; depois de desconectar a conexão fica revogada (`motivo_revogacao = usuario`) e o `/api/mcp` responde 401
- [x] Parte 6: publicação e orientação (2026-11-19). Variáveis e checagem pós-publicação em [`deploy/`](../deploy/README.md#conector-do-claude-apimcp), passo a passo no modal e neste README, README no formato padrão. Publicar (merge na `master`) e o teste no Claude de verdade dependem do usuário

### Contexto do Brainiac (mudança de 2026-11-25)

Fase 0 (2026-11-25): todos os arquivos citados no plano existem e servem como descrito
(`lib/conector-claude/config.ts`, `lib/conector-claude/mcp/servidor.ts`, `app/api/db/claude-conexao/route.ts`,
`services/conector-claude/conexao.ts`, `components/conector-claude/conexao-modal/index.tsx`,
`components/conector-claude/autorizar/autorizar-cabecalho.tsx`, `public/images/icon.png`); nenhuma
decisão de outra pasta conflita; as duas perguntas em aberto do planejamento já têm resposta.
Decidido pelo Claude Code: as variáveis do Brainiac também entram no `.env.example` (o deploy lê
`.env` por `env_file`, sem mudar o `docker-compose.yml`); o painel do Brainiac na coluna escura
reaproveita as classes do quadro da pessoa em `autorizar/index.tsx`
(`border-primary-foreground/15 bg-primary-foreground/5`). O logo do Claude (item 5) depende de
baixar o arquivo do kit de imprensa da Anthropic, o que pede o ok do usuário; sem ele fica o "C"
(decisão #20). O usuário autorizou o download (2026-11-25).

- [x] Fase 0 (2026-11-25)
- [x] 1: variáveis `BRAINIAC_*`, `getBrainiacConector()` e `brainiac` no `GET /api/db/claude-conexao` (2026-11-25)
- [x] 2: `INSTRUCOES` e a linha do `softflow_eu` (2026-11-25)
- [x] 3: `public/images/claude.svg` e os logos na autorização e no modal (2026-11-25). O press kit é um ZIP com o logo completo, o Spark e o ícone; usado o `ClaudeIcon-Rounded.svg` (spark sobre quadrado arredondado), que ocupa o lugar do quadrado "C" sem redesenhar. O kit não traz diretrizes de uso por escrito
- [x] 4: modal em duas colunas com `EnderecoCopiavel` (dois estados e mobile) (2026-11-25). A tela de confirmação do Desconectar passa a aparecer na coluna direita, com a esquerda fixa
- [x] 5: conferência (2026-11-25); detalhes em "Testes feitos e pendências"
- [x] 6: README no formato padrão e status (2026-11-25)

### Consulta completa e Claude Code (mudança de 2026-11-25)

Fase 0 (2026-11-25): os arquivos citados existem e servem como descrito (`consultarCaso` em
`lib/conector-claude/mcp/caso.ts`, `isRedirectUriPermitida` usada por `app/api/oauth/register` e
`lib/conector-claude/pedido-autorizacao.ts`, `claude_conexoes` em `db/schema.ts`, revogação em
`lib/db/claude-conector.ts`, `listCaseAttachmentsByRegistro` + `createCaseAttachmentSignedDownloadUrl`
por trás de `GET /api/db/casos/[registro]/anexos`). As duas perguntas em aberto foram respondidas pelo
código e pela API (ver acima). Nenhuma decisão de outra pasta conflita; a #24 revoga em parte a #4 e
a #25 revoga a #11, ambas registradas pelo planejamento. Decidido pelo Claude Code: o seletor
Claude/Claude Code usa o `Tabs` de `components/ui/tabs.tsx` (pill discreto, `design-system.md`); a
migração é a `0012`, gerada com `npm run db:migrate`; anexos chamam as funções de `lib/` direto
(sem passar pela rota), com a mesma checagem de `list-case-attachment` pelas permissões da conexão.

- [x] Fase 0 (2026-11-25)
- [x] Parte 1: consulta completa (2026-11-25). `lib/conector-claude/mcp/consulta.ts` (a consulta saiu de `caso.ts`): seções de textos, anotações (30 mais recentes + "+n anotações antigas"), clientes, relações (reserva em `/projeto-casos-relacoes` se a chave não vier) e anexos com link assinado de 5 min (`list-case-attachment`), parâmetro `secoes`, descrição da ferramenta e linha nova nas `INSTRUCOES`. Datas do legado reformatadas sem converter fuso; anexos em `America/Sao_Paulo`. Conferido com o JSON real dos casos 104106 e 95348 (anotações, cliente, descrição com `
`), anexos reais do 95348 no S3, sem a permissão, caso sem anexos, 35 anotações e uma relação montada (nenhum caso recente com relação encontrado), e pelo cliente MCP do SDK (instruções, esquema de `secoes`, seção inválida recusada). A chamada completa com uma conexão real fica para o teste no Claude
- [x] Parte 2: loopback e tipo de cliente (2026-11-25). `isRedirectUriLoopback` (regex no texto cru: `http`, `localhost`/`127.0.0.1`, porta 1 a 65535, `/callback` exato), `tipoClienteDoRedirect` e `NOME_TIPO_CLIENTE` em `config.ts`; coluna `tipo_cliente` (migração `0012_conector_claude_tipo_cliente`, **aplicada no banco do `.env` em 2026-11-25** com o ok do usuário; as 8 conexões existentes ficaram `claude`); revogação só do mesmo tipo; `GET /api/db/claude-conexao` com `conexoes` (mantém `conectado`; `conectadoEm`/`ultimoUsoEm` de topo ficam até a Parte 3); `DELETE ?tipo=` (Zod). Tela de autorização: "Conectar o Claude Code ao Softflow" com retorno loopback. Conferido: 22 endereços aceitos/recusados (inclusive `localhost.evil.com`, `https`, `/cb`, query, fragmento, `..`, maiúsculas, sem porta, porta 0 e 65536, `[::1]`); DCR loopback aceito e os dois inválidos recusados; título da tela; `GET` com a lista; `DELETE ?tipo=xyz` → 400, `?tipo=claude-code` → 0 revogadas. Falta o ponta a ponta no Claude Code (`claude mcp add` + `/mcp` → Authenticate) sem derrubar a conexão do Claude no app, que pede a senha do usuário
- [x] Parte 3: modal (2026-11-25). `conexao-modal/secao-softflow.tsx` (seletor com o `Tabs` do repositório, lembrado em `localStorage` com try/catch; lista por tipo com Desconectar só com ícone ou "Como conectar", que abre as instruções abaixo da linha; nota "Pode abrir casos"), `instrucoes-softflow.tsx` (passos dos dois tipos, o que copiar dentro do passo, decisão #26), `confirmar-desconexao.tsx` ("Desconectar o Claude Code?", `DELETE ?tipo=`), `cabecalho-secao.tsx`, `PassosNumerados` com bloco por passo e `utils.ts` (nomes, comando, "Desde … · usado …"). O rodapé perdeu o "Desconectar o Softflow"; o `GET` perdeu `conectadoEm`/`ultimoUsoEm` de topo. Linha do Claude (app e web) sem conexão diz "Para planejar e abrir casos pelo chat" (o protótipo só tinha o texto do Claude Code). Conferido no navegador: estado real (só Claude), "Como conectar" do Claude Code, sem conexão nas duas abas e a escolha salva, duas conexões, confirmação e desconectar só o Claude Code (a conexão real do Claude continuou), 390px nos dois estados sem rolagem lateral
- [x] Parte 4: README no formato padrão e status (2026-11-25)

### Casos em lote, busca de casos e agenda do dev (mudança de 2026-11-25)

Fase 0 (2026-11-25): os arquivos citados existem (`components/casos/filtros/casos-filtros-mappers.ts`,
`lib/casos/criar-caso.ts`, `lib/conector-claude/mcp/servidor.ts`, `claude_previas_caso` em
`db/schema.ts`, `GET /auxiliar/agenda-dev` com `tem_caso_iniciado`, `POST /projeto-casos-relacoes` com
`tipo_relacao 2` = "É FILHO DE"). Perguntas 2 e 3 respondidas pelo código; 1 e 4 ficam para testar na
API de dev nas Partes 3 e 1. Aberta a P4 (permissão da agenda de outra pessoa). Decidido pelo Claude
Code:

- **Filtros da busca:** `filtrosToProjetoMemoriaParams` depende de tipos e helpers de `components/` e
  de catálogos carregados na tela; o conector monta os parâmetros numa função pura própria em
  `lib/casos/` (mesmos nomes de parâmetro do legado), com a versão resolvida por
  `resolveVersaoProdutoForApi` (`lib/casos/versao-produto.ts`) e o status por nome resolvido pelo
  catálogo `/auxiliar/status` (função nova em `lib/auxiliar/catalogos.ts`). `setor` vai pelo nome, como
  a tela.
- **Sprint atual:** o `softflow_eu` só lista os projetos do setor, e o Painel usa o projeto escolhido
  pela pessoa (salvo no navegador). A agenda escolhe, entre os projetos do setor (`listarProjetos`), o
  que tem `data_inicial ≤ hoje ≤ data_final` (`America/Sao_Paulo`); com mais de um, o de início mais
  recente; com nenhum, chama a agenda sem `Cronograma_id` e diz "sem sprint em andamento".

- [x] Fase 0 (2026-11-25); P4 respondida (decisão #33)
- [x] Parte 1: `softflow_buscar_casos` (2026-11-25). `lib/casos/filtros-busca.ts` (filtros resolvidos → parâmetros do `GET /projeto-memoria`, mesmos nomes da tela; `temFiltroBusca`), `lib/conector-claude/mcp/busca.ts` (status por nome ou id pelo catálogo `/auxiliar/status` só de `CASO` ou `REPORT`; versão pela sequência com `todas` ou pelo texto; cursor próprio em base64url com o cursor do legado e a página, porque o legado ignora `page`), `getStatusCatalogo` + `listarStatus` e o tipo `status` no `softflow_buscar_opcoes`, ferramenta com o roteiro da decisão #31 na descrição e a linha da busca nas `INSTRUCOES`. Conferido pelo cliente MCP do SDK em memória: 6 ferramentas e o esquema, sem filtro e só com cursor recusados, cursor inválido, data fora de AAAA-MM-DD, sem `list-case`, status por nome/id/parcial e não reconhecido, parâmetros gerados. Na API de dev, com os mesmos parâmetros pelo proxy da tela: texto (caixa e acento), produto + status + planejado + período (1 caso), 467 abertos do SOFTCOMSHOP em páginas de 20 com o cursor continuando a lista. A API levou de 11 a 35 s por busca com texto. A chamada com uma conexão real fica para o teste no Claude
- [x] Parte 2: `softflow_agenda` (2026-11-25). `lib/conector-claude/mcp/agenda.ts` (`escolherSprintAtual`, `formatarAgenda` e helpers puros; `montarAgenda` com até 4 linhas da agenda buscadas ao mesmo tempo), `getAgendaDevCatalogo` em `lib/auxiliar/catalogos.ts`, `inicio`/`fim` em `listarProjetos`, ferramenta e linha nas `INSTRUCOES`. Conferido na API de dev: `agenda-dev` com `Cronograma_id` devolve as linhas da sprint (com as contagens dela) e sem ele a agenda geral (`Cronograma_id 0`); para quem não tem casos nos produtos da agenda na sprint, a lista vem vazia (o texto explica e aponta o Painel). Como no Painel, abertos (1 e 2) filtram pela sprint e retornos (4) não; a busca de cada status só acontece quando a contagem da agenda é maior que zero. "Em andamento" usa `status_tempo = INICIADO` dos casos trazidos; se `tem_caso_iniciado` vier marcado e o caso iniciado não estiver entre os 10 trazidos, a linha diz "Há um caso iniciado em <produto>; veja no Painel" (o caso também continua na lista de abertos). Formatação conferida com os dados reais do dev 1809 na sprint 3291 (5 linhas, 18 abertos num produto → 10 + "+8 no Painel", importância decrescente e número crescente no empate), mais um iniciado e um retorno montados; sprint escolhida pela data (3291 em 25/11 e 30/11, nenhuma em 16/12 sem projeto cadastrado); agenda vazia; pelo cliente MCP do SDK, 7 ferramentas, instrução nova e outra pessoa sem `audit-all-users` recusada (decisão #33). A chamada com uma conexão real fica para o teste no Claude
- [x] Parte 3: lote (`softflow_preparar_casos` e `softflow_abrir_casos`) (2026-11-25). Coluna `tipo` em `claude_previas_caso` (migração `0013_conector_claude_previa_tipo`, **aplicada no banco do `.env` em 2026-11-25** com o ok do usuário; esse banco é o mesmo da produção, e a coluna tem default, então o código publicado segue funcionando), `setPreviaPayload`, `lib/conector-claude/mcp/lote.ts` e as duas ferramentas. Em `caso.ts`, a resolução saiu de `prepararCaso` para `resolverCaso` (sem gravar), com `criarCatalogosCache` para buscar cada catálogo uma vez por requisição; `abrirCaso` recusa prévia de lote e `erroDaApi` não repete a frase quando o legado a manda em `message` e em `errors`. Decidido pelo Claude Code: `pai.novo.resumo` é opcional (padrão `titulo_base`); a linha de origem das partes leva "(lote de N casos, pai X)" e a do pai novo "(caso pai de um lote de N casos)", com o número do pai trocado na abertura; a relação "É FILHO DE" tem descrição "PARTE n/N de: <titulo_base>" e a "É PAI DE", o título da parte; cada parte é aberta e ligada antes da seguinte; depois de começar, a retomada vale mesmo com a prévia vencida. Conferido na API de dev com a sessão do navegador (rota temporária, removida, ligada a uma conexão de teste já revogada, também removida): lote de 3 com pai novo no Softflow, projeto 3278, com o resumo da parte 2 apagado na prévia gravada → parou na parte 2 com pai **104305** e parte 1 **104306** abertos e ligados; restaurado o resumo, a mesma chamada abriu só **104307** e **104308**; a terceira chamada devolveu o mesmo resultado sem criar nada; o pai ficou com as três "É PAI DE", a parte 2 com a importância sobreposta (5) e a linha de origem com o pai; a descrição do pai com a lista das partes. Prévia de 12 partes com pai existente (104305): `PARTE 01/12` a `12/12`, uma parte com dev inexistente bloqueou o lote e a abertura foi recusada. Pelo cliente MCP do SDK: 9 ferramentas, anotações, menos de 2 e mais de 15 casos recusados, sem `create-case`
- [x] Parte 4: README no formato padrão e status (2026-11-25). A especificação foi para o "Histórico da implementação"; o passo 7 da `xp-planejar` (Brainiac) ficou como pendência para o usuário, em "Testes feitos e pendências"

### Editar caso e anotar (mudança de 2026-12-16)

Fase 0 (2026-12-16): os arquivos e funções citados existem e nenhuma decisão de outra pasta conflita.
Sem perguntas abertas. As regras de report foram simuladas com `computeCasoEditSync` +
`computeCasoEditSave` a partir de 7 estados (caso/análise 1/0, 1/20, 1/21, 8/21, 8/0, 10/23, 9/20): a
tabela da especificação bate, com uma exceção, descrita abaixo. Decidido pelo Claude Code:

- **Exceção da tabela:** com a análise já em 21 e o caso fora do 8, pedir caso 8 leva a análise a `"0"`
  (o sync limpa a análise 21 quando o status do caso muda), e não a mantém em 21. Vale o código, como a
  especificação manda; a prévia mostra a mudança com `[automático]`.
- **Vários campos no mesmo pedido:** as funções esperam uma mudança por vez, como na tela. O conector
  aplica versão, depois `status`, depois `status_analise`, com o sync entre elas, e só marca como
  alterado o campo que muda em relação ao passo anterior.
- **Regra que desfaz um pedido:** se, depois das regras, um campo pedido terminar com outro valor (dev
  diferente de 631 com caso 8, ou versão normal junto com caso 8 num report que já está no 8), vira
  "Falta resolver". Generaliza a regra do dev 631 da especificação.
- **Importância em report** usa o catálogo de `CASO`, como o card de classificação da tela.
- **Pergunta 3 (dev):** nenhuma tela manda `NaoPlanejado` nem `atribuido_qa: 0` sozinhos (a aba Produção
  manda o primeiro com tempo e tamanho; o formulário manda o segundo com todos os campos). Testar na
  Parte 3, junto com `InformacoesAdicionais` e `Modulo` vazios: o `PUT` de produção do legado ignora
  texto vazio (decisão #9 de [`casos/`](../casos/decisoes.md)), e o `PATCH` pode fazer o mesmo.

- [x] Fase 0 (2026-12-16)
- [x] Parte 1: data limite não é limpa ao marcar Requisito Incompleto (`(reports)`) (2026-12-16). `use-report-acoes.tsx`, `compute-caso-edit-save.ts` e `caso-resumo-status-actions.tsx`. Conferido com eslint, build e a simulação dos 7 estados (nenhum resultado traz mais `dataLimite`; o dev 631 continua). Conferido na tela com a API de dev: 105390 pela listagem e 105472 pela edição foram para caso 8, análise 21 e dev 631 com a data limite intacta; na listagem, os incompletos aparecem agrupados por prazo. O caso "análise já em 21" do critério 10 só foi conferido na simulação
- [x] Parte 2: base compartilhada (`atualizar-caso.ts`, `criar-anotacao.ts`, `lib/casos/edicao/`) (2026-12-16). As funções puras de `report-analise-modal/utils.ts` foram para `lib/casos/edicao/report-analise.ts`; os caminhos antigos são pontes. Simulação dos 7 estados idêntica à da Parte 1, eslint e build. Na tela, com a API de dev: report 105472 de volta a Aberto (caso 8 → 1, análise 21 → 0, data limite intacta), caso 105634 salvo com texto novo em Informações adicionais e anotação criada. Não testada a conclusão de report, para não mandar DM a pessoas reais. Já respondido para a Parte 3: `PATCH` só com `InformacoesAdicionais: ""` limpa o campo (volta `null`) e não mexe no resto
- [x] Parte 3: anotação e edição de caso (2026-12-16). `lib/conector-claude/mcp/anotacao.ts` e `edicao.ts`, as três ferramentas em `servidor.ts`, as duas linhas nas `INSTRUCOES`, "Pode editar casos" no `softflow_eu` e `recusaPorTipo` em `caso.ts` (código de um tipo usado na ferramenta de outro diz qual chamar). `tipo = 'edicao'` sem migração; a prévia guarda o PATCH, o valor anterior de cada campo, a anotação e o andamento. `atualizarCaso` recebe `ultimaAnotacao`, para a DM de report concluído levar a anotação da própria edição. Decidido pelo Claude Code: prévia com pendência e nenhuma mudança válida não gera código; resumo com quebra de linha vira uma linha só; sem resposta do legado no PATCH, repetir o código confere o caso e, se os campos já têm o valor novo, só termina o que falta. **Report é recusado por `softflow_preparar_edicao` até a Parte 4** (a anotação já vale para report). Conferido com a API simulada (cliente MCP em memória, 30 cenários: critérios 1 a 5, 7, 8 e 9, prévia vencida, recusa do legado, códigos de outro tipo, sem resposta) e com a API de dev no caso 105634, com as prévias em memória para não gravar no banco da produção: cada campo menos categoria e origem, três gravações simultâneas (um PATCH e uma anotação), conflito com edição no meio, repetição do código e anotação repetida. O caso voltou ao estado original; sobraram nele as duas anotações de teste. Resposta da pergunta 3: `NaoPlanejado`, `atribuido_qa: 0` e `Modulo: ""` sozinhos funcionam e não mexem em mais nada (QA volta com id `"0"`, módulo volta `null`). `data_anotacao` vem na hora de São Paulo. Falta a gravação e a releitura da prévia `pe_` no Postgres de verdade, que só o conector conectado exercita
- [x] Parte 4: reports no conector (2026-12-16). `lib/casos/edicao/aplicar-edicao-report.ts` (função pura: aplica versão, status e análise, com `computeCasoEditSync` entre os passos e `computeCasoEditSave` no fim), `buildReportUpdateFields` tirado de `buildCasoUpdatePayload` (a tela e o conector montam os `report_*` no mesmo lugar), `status_analise` em `softflow_buscar_opcoes` e `softflow_preparar_edicao`, `[automático]` e avisos na prévia (DM ao concluir, incompleto sem anotação, ocorrência na tela). Decidido pelo Claude Code: a prévia mostra também a conclusão e o responsável pela análise quando mudam; a hora da conclusão é a da gravação, não a da prévia; versão nova junto com o status que o report já tem respeita os dois pedidos (na tela, voltar o status ao valor original no mesmo formulário é ignorado), o que substitui o exemplo "versão normal junto com caso 8" da Fase 0; trocar o dev repetindo o status 8 ou a análise 21 que o report já tem é aceito, como na tela, porque a regra do dev 631 só vale quando o status muda. A análise 25 (Não procedente) segue o código da tela: não muda o caso nem a conclusão. Conferido com a API simulada: 204 combinações (12 estados × 17 pedidos) com os mesmos status, dev e `report_*` de uma simulação do formulário, nenhuma com `report_data_limite`, fora os 3 casos da versão com o status atual; conflitos, Duplicado recusado, DM com a anotação da edição. Na API de dev, report 105472: análise 23, BACKLOG, caso 8, análise 20 com caso em 8, análise 21 e a volta ao estado original, com a data limite intacta em todos os passos. Conclusão de report só na simulação, para não mandar DM a pessoas reais
- [x] Parte 5: telas e documentação (2026-12-16). `podeEditarCaso` e `podeAnotar` na página de autorização e no `GET /api/db/claude-conexao`; lista de permissões com os dois itens novos, "Excluir casos" em "Não vai poder" e o aviso amarelo só com o que o perfil não permite; modal com "Pode abrir casos: Sim · Editar: Sim". Também atualizados, porque ficariam errados: a coluna escura do modal ("Nenhum caso é criado ou editado sem você confirmar", e os itens de edição e anotação) e o texto do Desconectar. Conferido no navegador com o perfil real e com perfis simulados (só `list-case` e nenhum), em 800px e 390px, e o modal em 1280px e 390px. README no formato padrão, contexto e status

### ChatGPT e Codex (mudança de 2026-12-16)

Fase 0 (2026-12-16): os arquivos e funções citados existem e nenhuma decisão de outra pasta conflita. P5 a
P7 respondidas (decisões #46 a #48).

Conferido:

- **Pergunta em aberto 2 (dev), respondida pelo código-fonte do Codex** (`openai/codex`, `main`,
  `codex-rs/rmcp-client/src/oauth_callback.rs` e `oauth_client_registration.rs`; o Codex não foi executado):
  o DCR vai com `client_name: "Codex"` e `token_endpoint_auth_method: "none"`. Com
  `authorization_response_iss_parameter_supported: true` e o `issuer` nos metadados, o retorno é
  `http://127.0.0.1:<porta>/callback`; sem isso, `/callback/<id>`, com 12 caracteres base64url. Depois do
  item 1, portanto, o caso normal é **sem** `<id>`, e o tipo `codex` sai do `client_name`. Retorno com
  `localhost` e `<id>` continua recusado.
- **ChatGPT:** a [documentação](https://developers.openai.com/plugins/build/auth) confirma o endereço fixo
  quando o servidor anuncia o emissor, com o mesmo valor em `issuer` e em `authorization_servers` (já é
  assim) e `iss` em toda resposta. Ela **não diz** o que o ChatGPT manda no DCR (`redirect_uris`,
  `client_name`, método de autenticação). Só o teste real confirma.
- **`iss`:** vai no sucesso e no cancelamento, os dois únicos retornos por redirecionamento. Os demais erros
  ficam na tela e não redirecionam.
- **Banco:** `tipo_cliente` é texto livre, sem migração. A validação do `DELETE ?tipo=` sai de
  `TIPOS_CLIENTE`.
- **Anotações das ferramentas:** as 12 já têm `readOnlyHint`, que é o que o ChatGPT usa para pedir
  confirmação ao gravar.

Fora do plano, entram na entrega porque ficariam errados:

- `INSTRUCOES` manda a pessoa ao "menu do usuário → Claude", e as mensagens de conexão expirada dizem
  "conecte o Claude de novo" (`with-conector-permission.ts`, `legacy-token.ts`).
- O título da página de autorização é fixo em "Conectar o Claude".
- `tipoClienteDoRedirect` só recebe o endereço: passa a receber também o nome do cliente, nos dois lugares que
  a usam (a página e o `POST /api/oauth/autorizar`).

Decidido pelo Claude Code:

- **Linha de origem do Claude Code** passa a dizer "Aberto pelo Claude Code…", pela decisão #43 (hoje diz
  "Claude"). A edição reconhece os quatro nomes e preserva a linha original, seja qual for o cliente que edita.
- **Registro recusado** grava no log o `client_name` e os endereços pedidos, para descobrir o que o ChatGPT
  manda se o primeiro teste falhar.
- **Erro na autorização:** usa o nome do cliente quando o endereço de retorno é conhecido; senão, "Volte ao
  aplicativo".
- **Anotar** continua dependendo de `list-case` (decisão #40). O protótipo mostra o item sempre permitido.
- **Logos:** não há arquivo oficial da OpenAI no repositório. Fica o quadro neutro com a inicial até o usuário
  enviar os arquivos.
- **Espaçamentos** de 10, 12, 14 e 20 px do protótipo vão para a escala 8/16/24. Nenhum token novo.

- [x] Fase 0 (2026-12-16)
- [x] Parte 1: login e tipos (2026-12-16). Emissor anunciado nos metadados; endereço fixo do ChatGPT e `/callback/<id>` do Codex na lista; `resolverTipoCliente(redirectUri, nomeCliente)` no lugar de `tipoClienteDoRedirect`, chamado só em `validarPedidoAutorizacao`, que devolve `tipoCliente` à página e à rota; `lib/conector-claude/linha-origem.ts` com a linha dos quatro clientes (abertura, lote e edição); registro recusado no log; textos sem "Claude" nas instruções e na conexão expirada. Conferido: 12 endereços aceitos com o tipo certo e 24 recusados (critério 7), a linha nos quatro tipos com e sem lote e preservada na edição, metadados e três recusas do registro no dev server, eslint e build. Nenhum registro aceito foi feito no dev server, porque o banco do `.env` é o da produção; o login de ponta a ponta fica para o teste real
- [x] Parte 2: telas e documentação (2026-12-16). `conexao-modal/` virou `assistentes-ia/` (sheet), `logo-cliente.tsx` por tipo, autorização e erro com o cliente que conecta, menu "Assistentes de IA" com a quantidade. Decidido pelo Claude Code: a data da conexão foi para o `title` da linha; o Brainiac mantém o passo "Entrar no Brainiac", que o protótipo tinha resumido; o aviso amarelo diz "só vai consultar e anotar" ou "só vai consultar", conforme `list-case`. Conferido no navegador em 1280 e 390 px (detalhes em "Testes feitos e pendências"), eslint e build

### Plano de implementação (original)

Um commit por parte, na `dev`, com escopo `(conector-claude)`.

1. **Refatoração sem mudança de comportamento.** `lib/casos/criar-caso.ts`, helpers puros de
   payload e versão em `lib/casos/`, chamadas dos catálogos em `lib/`. A rota
   `POST /api/projeto-casos` e as rotas `/auxiliar/*` passam a usar as funções novas. Conferir a
   abertura de caso pela tela (com DM no Discord) na API de dev.
2. **Banco e OAuth.** Tabelas, migração, metadados `.well-known`, `register`, `token`,
   `POST /api/oauth/autorizar`, cifra do token Soft Flow e `withConectorPermission`. Testar o
   fluxo com o MCP Inspector (`npx @modelcontextprotocol/inspector`) apontando para o ambiente
   local.
3. **Tela de autorização** (`/oauth/autorizar`): layout do login, estados do protótipo, guard de
   login com volta, "Não é você?", cancelar e erro.
4. **Servidor MCP e ferramentas.** As cinco ferramentas, prévia com pendências, abertura
   idempotente, linha de origem, refresh do token Soft Flow e `401` com `WWW-Authenticate`.
   Testar com o MCP Inspector e depois no Claude com o conector personalizado de uma conta
   de teste, abrindo um caso de teste num projeto de teste da API de dev.
5. **Menu do usuário e modal "Conexão com o Claude"**, com `GET`/`DELETE` em
   `/api/db/claude-conexao`. Desconectar e conferir que a ferramenta seguinte pede reconexão.
6. **Publicação e orientação.** Variáveis novas (`CLAUDE_CONECTOR_CHAVE`, URL pública) no
   `docs/deploy/`, passo a passo para cada pessoa adicionar o conector na própria conta, e atualização
   desta pasta no formato padrão. Avisar o usuário para ajustar o passo 7 da skill
   `planejar-softcom` (abrir o caso pelo conector em vez de entregar o texto para colar).
