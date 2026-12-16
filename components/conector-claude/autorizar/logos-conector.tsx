import Image from "next/image";
import { ArrowLeftRight } from "lucide-react";
import type { TipoCliente } from "@/lib/conector-claude/config";
import { LogoCliente } from "../logo-cliente";

/** Logos cliente ↔ Softflow (decisão #20), sobre fundo escuro (`bg-primary`). */
export function LogosConector({ tipo }: { tipo: TipoCliente }) {
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <LogoCliente tipo={tipo} className="h-12 w-12" />
      <ArrowLeftRight className="h-5 w-5 text-primary-foreground/60" />
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-yellow p-1.5">
        <Image
          src="/images/icon.png"
          alt=""
          width={48}
          height={48}
          className="h-full w-full object-contain"
        />
      </span>
    </div>
  );
}
