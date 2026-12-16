import { cn } from "@/lib/utils";

/** Quantas conexões ativas ("2 conectados", verde) ou "Não conectado" (cinza): menu e sheet. */
export function ConexaoPill({ quantidade }: { quantidade: number }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold",
        quantidade > 0
          ? "bg-panel-badge-fixed-bg text-panel-badge-fixed"
          : "bg-muted text-muted-foreground",
      )}
    >
      {quantidade === 0
        ? "Não conectado"
        : `${quantidade} ${quantidade === 1 ? "conectado" : "conectados"}`}
    </span>
  );
}
