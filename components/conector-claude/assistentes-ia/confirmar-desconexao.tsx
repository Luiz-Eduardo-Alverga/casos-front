"use client";

import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDesconectarClaude } from "@/hooks/claude-conexao/use-claude-conexao";
import { NOME_TIPO_CLIENTE } from "@/lib/conector-claude/config";
import type { TipoClienteConexao } from "@/services/conector-claude/conexao";
import { nomeConexao } from "./utils";

/** Janela própria, sobre o sheet: desconecta um cliente; os outros continuam (decisões #25 e #44). */
export function ConfirmarDesconexao({
  tipo,
  onFechar,
}: {
  tipo: TipoClienteConexao;
  onFechar: () => void;
}) {
  const desconectar = useDesconectarClaude();
  const nome = nomeConexao(tipo);

  async function confirmar() {
    try {
      await desconectar.mutateAsync(tipo);
      toast.success(`${nome} desconectado`, { position: "top-right" });
      onFechar();
    } catch {
      toast.error("Não foi possível desconectar. Tente de novo.", {
        position: "top-right",
      });
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !desconectar.isPending && onFechar()}>
      <DialogContent className="w-[calc(100vw-32px)] max-w-md gap-4 rounded-lg bg-card p-6">
        <div className="flex flex-col gap-2 pr-6">
          <DialogTitle className="text-lg font-semibold text-text-primary">
            Desconectar o {nome}?
          </DialogTitle>
          <DialogDescription className="text-sm text-text-secondary">
            O {NOME_TIPO_CLIENTE[tipo]} não vai mais consultar nem alterar casos em seu nome até
            você conectar de novo. As outras conexões continuam.
          </DialogDescription>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onFechar} disabled={desconectar.isPending}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={confirmar} disabled={desconectar.isPending}>
            {desconectar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Desconectar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
