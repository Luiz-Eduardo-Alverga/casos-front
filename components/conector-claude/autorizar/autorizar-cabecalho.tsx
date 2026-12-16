import { NOME_TIPO_CLIENTE, type TipoCliente } from "@/lib/conector-claude/config";
import { LogosConector } from "./logos-conector";

/** Logos cliente ↔ Softflow, título com o cliente que está conectando (decisão #43) e apoio. */
export function AutorizarCabecalho({ tipo }: { tipo: TipoCliente }) {
  const nome = NOME_TIPO_CLIENTE[tipo];
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <LogosConector tipo={tipo} />
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-primary-foreground">
          Conectar o {nome} ao Softflow
        </h1>
        <p className="text-sm text-primary-foreground/70">
          O {nome} vai acessar o Softflow em seu nome, com as suas permissões.
        </p>
      </div>
    </div>
  );
}
