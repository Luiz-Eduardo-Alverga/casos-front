import Image from "next/image";
import type { TipoCliente } from "@/lib/conector-claude/config";
import { cn } from "@/lib/utils";

/** Decorativo: o nome do cliente vem sempre escrito ao lado. `className` define o tamanho. */
interface LogoClienteProps {
  tipo: TipoCliente;
  className: string;
}

/**
 * Logo do cliente conectado, só com arquivo oficial e sem alteração (decisões #20 e #49): o ícone do
 * press kit da Anthropic e o símbolo da OpenAI, o mesmo para o ChatGPT e o Codex.
 */
export function LogoCliente({ tipo, className }: LogoClienteProps) {
  if (tipo === "chatgpt" || tipo === "codex") return <LogoOpenAI className={className} />;
  return (
    <Image
      src="/images/claude.svg"
      alt=""
      width={48}
      height={48}
      className={cn("shrink-0", className)}
    />
  );
}

/** O arquivo já traz a margem exigida pela OpenAI: ocupa o quadro inteiro, sem recorte nem zoom. */
function LogoOpenAI({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block shrink-0 overflow-hidden rounded-lg border border-border-input bg-muted",
        className,
      )}
    >
      <Image
        src="/images/openai-blossom-black.svg"
        alt=""
        width={48}
        height={48}
        className="h-full w-full dark:hidden"
      />
      <Image
        src="/images/openai-blossom-white.svg"
        alt=""
        width={48}
        height={48}
        className="hidden h-full w-full dark:block"
      />
    </span>
  );
}
