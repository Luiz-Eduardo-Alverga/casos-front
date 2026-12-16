import { api } from "@/lib/axios";

export interface CriarAnotacaoResult {
  /** Status HTTP devolvido pela API Soft Flow. */
  status: number;
  /** Corpo devolvido pela API Soft Flow, sem alteração. */
  data: unknown;
}

/**
 * Cria anotação num caso (`POST /projeto-casos-anotacoes`, corpo `{ registro, anotacoes }`); o
 * autor é o dono do token. Usado pela rota `POST /api/projeto-casos-anotacoes` e pelo conector do
 * Claude. Erros da API (axios) são propagados para quem chamou tratar.
 */
export async function criarAnotacao(
  authorizationHeader: { Authorization: string },
  body: unknown,
): Promise<CriarAnotacaoResult> {
  const response = await api.post("/projeto-casos-anotacoes", body, {
    headers: {
      "Content-Type": "application/json",
      ...authorizationHeader,
    },
  });
  return { status: response.status, data: response.data };
}
