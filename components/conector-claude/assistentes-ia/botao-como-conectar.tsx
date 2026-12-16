import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Abre e fecha os passos de um cliente ou do Brainiac (decisão #45). */
export function BotaoComoConectar({
  nome,
  aberto,
  controla,
  onClick,
}: {
  nome: string;
  aberto: boolean;
  /** `id` do bloco de passos. */
  controla: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      aria-expanded={aberto}
      aria-controls={aberto ? controla : undefined}
      aria-label={`Como conectar o ${nome}`}
      className="ml-auto shrink-0"
    >
      Como conectar
      <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
    </Button>
  );
}
