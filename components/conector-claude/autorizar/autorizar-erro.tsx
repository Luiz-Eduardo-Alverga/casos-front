import { AlertCircle } from "lucide-react";
import { NOME_TIPO_CLIENTE, type TipoCliente } from "@/lib/conector-claude/config";

/** Pedido inválido: nunca redireciona (decisão #4), só explica e manda voltar ao cliente. */
export function AutorizarErro({
  motivo,
  tipoCliente,
}: {
  motivo: string;
  tipoCliente?: TipoCliente;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-lg border border-primary-foreground/15 bg-primary-foreground/5 p-6 text-center"
    >
      <AlertCircle className="h-10 w-10 text-destructive" />
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold text-primary-foreground">
          Não foi possível conectar
        </h1>
        <p className="text-sm text-primary-foreground/80">{motivo}</p>
        <p className="text-sm text-primary-foreground/60">
          Volte ao {tipoCliente ? NOME_TIPO_CLIENTE[tipoCliente] : "aplicativo"} e tente conectar
          de novo.
        </p>
      </div>
    </div>
  );
}
