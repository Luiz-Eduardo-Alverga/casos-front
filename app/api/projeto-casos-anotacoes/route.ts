import { getAuthorizationHeader } from "@/lib/auth-server";
import { criarAnotacao } from "@/lib/casos/criar-anotacao";

export async function POST(request: Request) {
  try {
    const authHeaders = await getAuthorizationHeader();
    if (!authHeaders.Authorization) {
      return Response.json({ error: "Não autorizado" }, { status: 401 });
    }
    const body = await request.json();

    const result = await criarAnotacao(
      { Authorization: authHeaders.Authorization },
      body,
    );

    return Response.json(result.data, {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error: unknown) {
    const err = error as {
      response?: { status?: number; data?: { message?: string; error?: string } };
      message?: string;
    };
    console.error("Erro na API Route ao criar anotação:", error);
    const status = err?.response?.status ?? 500;
    const errorMessage =
      err?.response?.data?.message ??
      err?.response?.data?.error ??
      err?.message ??
      "Erro ao criar anotação";
    return Response.json({ error: errorMessage }, { status });
  }
}
