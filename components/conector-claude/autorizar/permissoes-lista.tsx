import { AlertTriangle, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Permissoes {
  podeAbrirCaso: boolean;
  podeEditarCaso: boolean;
  podeAnotar: boolean;
}

/** `permissao` ausente vale para qualquer pessoa; `acao` completa "Seu perfil não permite …". */
const PODE: { texto: string; permissao?: keyof Permissoes; acao?: string }[] = [
  { texto: "Consultar produtos, versões, projetos e pessoas" },
  { texto: "Consultar casos pelo número" },
  {
    texto: "Abrir casos em seu nome, depois que você confirmar no chat",
    permissao: "podeAbrirCaso",
    acao: "abrir casos",
  },
  {
    texto: "Editar casos e reports em seu nome, depois que você confirmar no chat",
    permissao: "podeEditarCaso",
    acao: "editar casos e reports",
  },
  {
    texto: "Anotar em casos quando você pedir",
    permissao: "podeAnotar",
    acao: "anotar em casos",
  },
];

const NAO_PODE = ["Excluir casos", "Ver sua senha"];

/** O que o Claude vai e não vai poder fazer; o que o perfil não permite sai riscado. */
export function PermissoesLista(permissoes: Permissoes) {
  const semPermissao = PODE.filter((i) => i.permissao && !permissoes[i.permissao]);
  const soConsulta = semPermissao.length === PODE.filter((i) => i.permissao).length;
  const acoesBloqueadas = new Intl.ListFormat("pt-BR", { type: "disjunction" }).format(
    semPermissao.map((i) => i.acao ?? i.texto),
  );

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-primary-foreground/15 bg-primary-foreground/5 p-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary-foreground/60">
          O Claude vai poder
        </p>
        <ul className="flex flex-col gap-2">
          {PODE.map((item) => {
            const bloqueado = semPermissao.includes(item);
            return (
              <li key={item.texto} className="flex items-start gap-2 text-sm">
                {bloqueado ? (
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-primary-foreground/40" />
                ) : (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
                )}
                <span
                  className={cn(
                    "text-primary-foreground",
                    bloqueado && "text-primary-foreground/50 line-through",
                  )}
                >
                  {item.texto}
                </span>
              </li>
            );
          })}
        </ul>
        {semPermissao.length > 0 && (
          <p className="flex items-start gap-2 rounded-md bg-status-warning/15 p-2 text-sm text-primary-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
            <span>
              Seu perfil não permite {acoesBloqueadas}.
              {soConsulta && " Você pode conectar, mas o Claude só vai consultar."}
            </span>
          </p>
        )}
      </div>

      <div className="h-px w-full bg-primary-foreground/15" />

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary-foreground/60">
          Não vai poder
        </p>
        <ul className="flex flex-col gap-2">
          {NAO_PODE.map((texto) => (
            <li key={texto} className="flex items-start gap-2 text-sm">
              <X className="mt-0.5 h-4 w-4 shrink-0 text-primary-foreground/40" />
              <span className="text-primary-foreground">{texto}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
