import { NOME_TIPO_CLIENTE, type TipoCliente } from "@/lib/conector-claude/config";

/**
 * Linha de origem que o conector deixa em Informações adicionais (decisões #8 e #43): diz por qual
 * cliente o caso foi aberto e por quem. `detalhe` entra entre parênteses no fim (lote).
 */
export function linhaOrigem(tipo: TipoCliente, nomePessoa: string, detalhe?: string): string {
  return `Aberto pelo ${NOME_TIPO_CLIENTE[tipo]} (conector Softflow) por ${nomePessoa}${detalhe ? ` (${detalhe})` : ""}.`;
}

const LINHA_ORIGEM = new RegExp(
  `^\\s*Aberto pelo (?:${Object.values(NOME_TIPO_CLIENTE).join("|")}) \\(conector Softflow\\) por .+$`,
);

/** Reconhece a linha de qualquer cliente, não só a do que está editando. */
export function ehLinhaOrigem(linha: string): boolean {
  return LINHA_ORIGEM.test(linha);
}
