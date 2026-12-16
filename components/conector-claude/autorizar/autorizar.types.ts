import type { TipoCliente } from "@/lib/conector-claude/config";

/** Dados da pessoa logada mostrados na tela de autorização. */
export interface PessoaAutorizacao {
  nome: string;
  email: string;
  setor: string;
  /** Tem `create-case`: sem ela o assistente não abre casos (decisão #5). */
  podeAbrirCaso: boolean;
  podeEditarCaso: boolean;
  podeAnotar: boolean;
}

export type EstadoAutorizacao =
  | { tipo: "sem-sessao"; loginHref: string }
  | {
      tipo: "erro";
      motivo: string;
      /** Ausente quando o pedido não permite saber qual é o cliente. */
      tipoCliente?: TipoCliente;
    }
  | {
      tipo: "pedido";
      pessoa: PessoaAutorizacao;
      /** Cliente que está conectando (decisão #43): nome, logo e textos da tela. */
      tipoCliente: TipoCliente;
      /** Parâmetros OAuth da query, reenviados no POST. */
      params: Record<string, string>;
      /** `/login?callbackUrl=...` desta mesma tela, para "Não é você?". */
      loginHref: string;
    };
