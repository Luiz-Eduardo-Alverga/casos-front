import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type {
  ClaudeConexao,
  ClaudeConexaoStatus,
  TipoClienteConexao,
} from "@/services/conector-claude/conexao";

/** Clientes do sheet, na ordem em que aparecem (decisão #45). */
export const CLIENTES: { tipo: TipoClienteConexao; nome: string; semConexao: string }[] = [
  { tipo: "claude", nome: "Claude (app e web)", semConexao: "Planejar e abrir casos" },
  { tipo: "claude-code", nome: "Claude Code", semConexao: "Implementar no terminal" },
  { tipo: "chatgpt", nome: "ChatGPT", semConexao: "Planejar e abrir casos" },
  { tipo: "codex", nome: "Codex", semConexao: "Implementar no editor" },
];

export const nomeConexao = (tipo: TipoClienteConexao): string =>
  CLIENTES.find((c) => c.tipo === tipo)?.nome ?? tipo;

/** "usado há 5 minutos" ou "ainda não usado". */
export function usoConexao(conexao: ClaudeConexao): string {
  if (!conexao.ultimoUsoEm) return "ainda não usado";
  const ha = formatDistanceToNow(new Date(conexao.ultimoUsoEm), {
    addSuffix: true,
    locale: ptBR,
  });
  return `usado ${ha}`;
}

/** "Conectado em 19/11/2026 16:50", para o `title` da linha. */
export function desdeConexao(conexao: ClaudeConexao): string {
  return `Conectado em ${format(new Date(conexao.conectadoEm), "dd/MM/yyyy HH:mm")}`;
}

/** "abrir, editar e anotar"; null se o perfil não permite nenhuma das três. */
export function acoesPermitidas(
  data: Pick<ClaudeConexaoStatus, "podeAbrirCaso" | "podeEditarCaso" | "podeAnotar">,
): string | null {
  const acoes = [
    data.podeAbrirCaso && "abrir",
    data.podeEditarCaso && "editar",
    data.podeAnotar && "anotar",
  ].filter((a): a is string => !!a);
  return acoes.length
    ? new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(acoes)
    : null;
}
