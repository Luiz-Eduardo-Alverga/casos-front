"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useClaudeConexao } from "@/hooks/claude-conexao/use-claude-conexao";
import type { TipoClienteConexao } from "@/services/conector-claude/conexao";
import { ConfirmarDesconexao } from "./confirmar-desconexao";
import { SecaoBrainiac } from "./secao-brainiac";
import { SecaoSoftflow } from "./secao-softflow";
import { CLIENTES } from "./utils";

/**
 * Sheet lateral "Assistentes de IA" (decisões #10, #44 e #45), aberto pelo menu do usuário: uma linha
 * por cliente (Claude, Claude Code, ChatGPT e Codex) e a recomendação do Brainiac.
 */
export function AssistentesIaSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, isLoading, isError, refetch, isFetching } = useClaudeConexao(open);
  const [confirmando, setConfirmando] = useState<TipoClienteConexao | null>(null);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex w-full max-w-[500px] flex-col gap-0 border-border-divider bg-card p-0 outline-none sm:max-w-[500px]">
          <SheetHeader className="shrink-0 border-b border-border-divider p-6 pb-4 pr-12">
            <SheetTitle className="text-lg font-semibold text-text-primary">
              Assistentes de IA
            </SheetTitle>
            <SheetDescription className="text-sm text-text-secondary">
              Planeje no chat e abra, edite ou consulte casos com a sua conta do Softflow. Nenhum
              caso é criado ou alterado sem o seu ok.
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
            {isLoading ? (
              <AssistentesIaSkeleton />
            ) : isError || !data ? (
              <div className="flex flex-col items-start gap-2 rounded-lg border border-border-divider p-4">
                <p className="text-sm text-text-error">Não foi possível carregar as conexões.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  disabled={isFetching}
                >
                  Tentar de novo
                </Button>
              </div>
            ) : (
              <>
                <SecaoSoftflow data={data} onDesconectar={setConfirmando} />
                <SecaoBrainiac brainiac={data.brainiac} />
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {open && confirmando && (
        <ConfirmarDesconexao tipo={confirmando} onFechar={() => setConfirmando(null)} />
      )}
    </>
  );
}

/** Espelha a seção Softflow (uma linha por cliente) e o cabeçalho do Brainiac. */
function AssistentesIaSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Carregando as conexões">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="ml-auto h-5 w-24 rounded-full" />
        </div>
        <div className="divide-y divide-border-divider rounded-lg border border-border-divider">
          {CLIENTES.map(({ tipo }) => (
            <div key={tipo} className="flex items-center gap-4 p-4">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
              <Skeleton className="h-8 w-24" />
            </div>
          ))}
        </div>
        <Skeleton className="h-3 w-64 max-w-full" />
      </div>
      <div className="flex flex-col gap-2 border-t border-border-divider pt-6">
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="ml-auto h-8 w-32" />
        </div>
        <Skeleton className="h-3 w-full" />
      </div>
    </div>
  );
}
