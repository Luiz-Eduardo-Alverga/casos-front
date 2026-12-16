import type { ProjetoMemoriaItem } from "@/interfaces/projeto-memoria";
import type { CasoUpdateReportFields } from "@/lib/casos/payload";
import { computeCasoEditSave } from "./compute-caso-edit-save";
import { computeCasoEditSync } from "./compute-caso-edit-sync";
import { buildCasoEditSnapshot } from "./edit-snapshot";
import { REPORT_STATUS_NAO_SELECIONADO_ID, normalizeAnaliseStatusForForm } from "./report-analise";

/** Campos pedidos que participam das regras de report. Ausente não foi pedido. */
export interface EdicaoReportPedido {
  /** Texto da versão (não a sequência). */
  versao?: string;
  status?: string;
  analiseStatus?: string;
  dev?: string;
}

export interface EdicaoReportResultado {
  status: string;
  /** "" quando a análise fica sem status. */
  analiseStatus: string;
  dev: string;
  /** Quando undefined, nenhum campo report_* vai no PATCH. */
  reportFields?: CasoUpdateReportFields;
}

/** Status da análise comparável: `"0"` e `"1"` são "não selecionado". */
export function analiseStatusComparavel(valor: string | null | undefined): string {
  const v = normalizeAnaliseStatusForForm(valor);
  return v === REPORT_STATUS_NAO_SELECIONADO_ID ? "" : v;
}

/**
 * Edita um report como o formulário da tela, sem formulário: cada campo pedido é uma mudança da
 * pessoa, seguida do sync ({@link computeCasoEditSync}); no fim, {@link computeCasoEditSave} monta
 * o que vai no PATCH. A ordem é versão → status → análise, e só conta como alterado o campo que muda
 * em relação ao passo anterior.
 */
export function aplicarEdicaoReport(
  item: ProjetoMemoriaItem,
  pedido: EdicaoReportPedido,
  userId: string | number,
): EdicaoReportResultado {
  const snapshot = buildCasoEditSnapshot(item);
  const form = {
    status: snapshot.casoStatus,
    analiseStatus: snapshot.analiseStatusForm,
    versao: String(item.produto?.versao ?? "").trim(),
    devAtribuido: pedido.dev ?? String(item.caso?.usuarios?.desenvolvimento?.id ?? ""),
  };
  const dirtyFields = { versao: false, status: false, analiseStatus: false };

  for (const campo of ["versao", "status", "analiseStatus"] as const) {
    const valor = pedido[campo];
    if (valor === undefined || valor === form[campo]) continue;
    const anterior = { ...form };
    form[campo] = valor;
    dirtyFields[campo] = true;

    const sync = computeCasoEditSync({
      statusCaso: form.status,
      analiseStatus: form.analiseStatus,
      versao: form.versao,
      previousStatusCaso: anterior.status,
      previousAnaliseStatus: anterior.analiseStatus,
      previousVersao: anterior.versao,
      isReport: true,
    });
    if (sync.nextStatusCaso !== undefined) form.status = sync.nextStatusCaso;
    if (sync.nextAnaliseStatus !== undefined) form.analiseStatus = sync.nextAnaliseStatus;
    if (sync.nextDev631) form.devAtribuido = "631";
  }

  const salvo = computeCasoEditSave({
    isReport: true,
    snapshot,
    formData: form,
    dirtyFields,
    defaultCasoStatusId: Number(snapshot.casoStatus),
    userId,
  });
  return {
    status: String(salvo.statusCasoFinal),
    analiseStatus: analiseStatusComparavel(
      salvo.reportFields?.analiseStatus ?? snapshot.analiseStatusApi,
    ),
    dev: salvo.devAtribuido,
    reportFields: salvo.reportFields,
  };
}
