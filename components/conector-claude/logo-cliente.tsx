import Image from "next/image";
import { NOME_TIPO_CLIENTE, type TipoCliente } from "@/lib/conector-claude/config";
import { cn } from "@/lib/utils";

/**
 * Logo do cliente conectado (decisão #20: só arquivo oficial). `claude.svg` é o ícone do press kit
 * da Anthropic, sem alteração. ChatGPT e Codex ficam com a inicial até haver arquivo da OpenAI.
 */
const LOGO: Partial<Record<TipoCliente, string>> = {
  claude: "/images/claude.svg",
  "claude-code": "/images/claude.svg",
};

/** Decorativo: o nome do cliente vem sempre escrito ao lado. `className` define o tamanho. */
export function LogoCliente({ tipo, className }: { tipo: TipoCliente; className: string }) {
  const src = LOGO[tipo];
  if (src) {
    return <Image src={src} alt="" width={48} height={48} className={cn("shrink-0", className)} />;
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg border border-border-input bg-muted text-base font-semibold text-text-primary",
        className,
      )}
    >
      {NOME_TIPO_CLIENTE[tipo].charAt(0)}
    </span>
  );
}
