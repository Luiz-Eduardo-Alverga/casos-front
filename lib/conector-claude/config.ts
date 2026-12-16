/**
 * Configuração do conector de assistentes de IA: Claude, ChatGPT e Codex (docs/conector-claude).
 * O endereço público vem de `SOFTFLOW_PUBLIC_URL` (decisão #13).
 */

const DEFAULT_PUBLIC_URL = "https://softflow.hostsoftcom.cloud";

/** Origem pública do Softflow, sem barra no fim (ex.: https://softflow.hostsoftcom.cloud). */
export function getPublicOrigin(): string {
  const raw = process.env.SOFTFLOW_PUBLIC_URL?.trim() || DEFAULT_PUBLIC_URL;
  return raw.replace(/\/+$/, "");
}

/** Endereço do servidor MCP; é o `resource` dos metadados (RFC 9728) e o que a pessoa cadastra no Claude. */
export function getMcpResourceUrl(): string {
  return `${getPublicOrigin()}/api/mcp`;
}

/** URL dos metadados do recurso protegido, usada no `WWW-Authenticate` do `/api/mcp`. */
export function getProtectedResourceMetadataUrl(): string {
  return `${getPublicOrigin()}/.well-known/oauth-protected-resource/api/mcp`;
}

/**
 * Endereço fixo do ChatGPT, usado porque o servidor anuncia o emissor
 * (`authorization_response_iss_parameter_supported`). O endereço com `<id>` não é aceito.
 */
const REDIRECT_URI_CHATGPT = "https://chatgpt.com/connector_platform_oauth_redirect";

/** Endereços de retorno aceitos, por igualdade exata (decisões #4 e #42). */
export const REDIRECT_URIS_PERMITIDAS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
  REDIRECT_URI_CHATGPT,
] as const;

/**
 * Retorno loopback do Claude Code e do Codex (decisões #24 e #42, RFC 8252): `http`, `localhost` ou
 * `127.0.0.1`, qualquer porta, caminho exato `/callback`, sem query nem fragmento. Comparação no
 * texto cru, para nada que o `URL` normalize (`/x/../callback`, maiúsculas, porta padrão) passar.
 */
const LOOPBACK_CALLBACK = /^http:\/\/(?:localhost|127\.0\.0\.1):(\d{1,5})\/callback$/;

/** Retorno do Codex com o id que ele deriva do endereço do servidor (base64url), só em `127.0.0.1`. */
const LOOPBACK_CALLBACK_CODEX =
  /^http:\/\/127\.0\.0\.1:(\d{1,5})\/callback\/[A-Za-z0-9_-]{1,64}$/;

function casaComPortaValida(regex: RegExp, uri: string): boolean {
  const m = regex.exec(uri);
  if (!m) return false;
  const porta = Number(m[1]);
  return porta >= 1 && porta <= 65535;
}

const isRedirectUriCodex = (uri: string) => casaComPortaValida(LOOPBACK_CALLBACK_CODEX, uri);

export function isRedirectUriLoopback(uri: string): boolean {
  return casaComPortaValida(LOOPBACK_CALLBACK, uri) || isRedirectUriCodex(uri);
}

export function isRedirectUriPermitida(uri: string): boolean {
  return (
    (REDIRECT_URIS_PERMITIDAS as readonly string[]).includes(uri) ||
    isRedirectUriLoopback(uri)
  );
}

/** Tipos de cliente; uma conexão ativa por pessoa e tipo (decisões #25 e #43). */
export const TIPOS_CLIENTE = ["claude", "claude-code", "chatgpt", "codex"] as const;
export type TipoCliente = (typeof TIPOS_CLIENTE)[number];

/**
 * Tipo de cliente de um `redirect_uri` já validado. No loopback sem id, o Codex e o Claude Code usam
 * o mesmo endereço e só o `client_name` do registro os separa. Esse nome é informado pelo próprio
 * cliente: serve para rótulo e para separar conexões, nunca para dar permissão.
 */
export function resolverTipoCliente(redirectUri: string, nomeCliente: string): TipoCliente {
  if (redirectUri === REDIRECT_URI_CHATGPT) return "chatgpt";
  if (isRedirectUriCodex(redirectUri)) return "codex";
  if (isRedirectUriLoopback(redirectUri)) {
    return /^codex\b/i.test(nomeCliente.trim()) ? "codex" : "claude-code";
  }
  return "claude";
}

export const NOME_TIPO_CLIENTE: Record<TipoCliente, string> = {
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
  codex: "Codex",
};

/** Escopo único anunciado (o que cada ferramenta pode fazer vem do RBAC da pessoa). */
export const ESCOPO_CONECTOR = "softflow";

export const CODIGO_TTL_MS = 5 * 60 * 1000;
export const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const PREVIA_TTL_MS = 15 * 60 * 1000;

/** Conector do Brainiac recomendado no modal (decisões #18 e #21); cada campo some sem a variável. */
export interface BrainiacConector {
  endereco: string | null;
  clientId: string | null;
}

export function getBrainiacConector(): BrainiacConector {
  return {
    endereco: process.env.BRAINIAC_MCP_URL?.trim() || null,
    clientId: process.env.BRAINIAC_OAUTH_CLIENT_ID?.trim() || null,
  };
}
