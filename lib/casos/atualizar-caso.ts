import { api } from "@/lib/axios";
import { CASO_STATUS_CONCLUIDO_ID } from "@/lib/casos/edicao/report-analise";
import {
  buildReportConcluidoNotifyInput,
  shouldNotifyReportConcluido,
} from "@/lib/discord/notify-report-concluido";
import { scheduleDiscordReportConcluidoNotify } from "@/lib/discord/schedule-notify";
import type { ProjetoMemoriaItem } from "@/interfaces/projeto-memoria";

type AuthorizationHeader = { Authorization: string };

export interface AtualizarCasoResult {
  /** Status HTTP devolvido pela API Soft Flow. */
  status: number;
  /** Corpo devolvido pela API Soft Flow, sem alteração. */
  data: unknown;
}

function parseProjetoMemoriaItem(data: unknown): ProjetoMemoriaItem | null {
  if (!data || typeof data !== "object") return null;
  const root = data as { data?: unknown; caso?: unknown };
  const inner = root.data;
  if (inner && typeof inner === "object" && "caso" in inner) {
    return inner as ProjetoMemoriaItem;
  }
  if ("caso" in root) {
    return root as ProjetoMemoriaItem;
  }
  return null;
}

async function fetchCasoSnapshot(
  id: string,
  authorizationHeader: AuthorizationHeader,
): Promise<ProjetoMemoriaItem | null> {
  try {
    const response = await api.get(`/projeto-memoria/${id}`, {
      headers: authorizationHeader,
    });
    return parseProjetoMemoriaItem(response.data);
  } catch (error) {
    console.warn(
      `[discord] falha ao ler snapshot do caso ${id} para notificar conclusão:`,
      error,
    );
    return null;
  }
}

/**
 * Atualiza caso/report na API Soft Flow (`PATCH /projeto-casos/{id}`, parcial) e, quando um
 * report passa a Concluído, agenda a DM no Discord para o relator e o responsável pelo feedback.
 * Usado pela rota `PATCH /api/projeto-casos/[id]` e pelo conector do Claude.
 *
 * `opcoes.ultimaAnotacao` substitui, na DM, a última anotação do caso: a edição pelo conector grava
 * a anotação depois do PATCH, e é ela que explica a conclusão.
 *
 * O caso é lido antes do PATCH, para saber se já estava concluído. Erros da API (axios) são
 * propagados para quem chamou tratar.
 */
export async function atualizarCaso(
  authorizationHeader: AuthorizationHeader,
  id: string,
  body: unknown,
  opcoes: { ultimaAnotacao?: string } = {},
): Promise<AtualizarCasoResult> {
  const goingToConcluido =
    Number((body as { status?: unknown } | null)?.status) ===
    CASO_STATUS_CONCLUIDO_ID;

  const snapshot = goingToConcluido
    ? await fetchCasoSnapshot(id, authorizationHeader)
    : null;

  const response = await api.patch(`/projeto-casos/${id}`, body, {
    headers: {
      "Content-Type": "application/json",
      ...authorizationHeader,
    },
  });

  if (
    goingToConcluido &&
    response.status >= 200 &&
    response.status < 300 &&
    shouldNotifyReportConcluido(snapshot) &&
    snapshot
  ) {
    const registro = Number(snapshot.caso?.id) || Number(id);
    const input = buildReportConcluidoNotifyInput(snapshot, registro);
    scheduleDiscordReportConcluidoNotify(authorizationHeader, {
      ...input,
      ultimaAnotacao: opcoes.ultimaAnotacao?.trim() || input.ultimaAnotacao,
    });
  }

  return { status: response.status, data: response.data };
}
