"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import type { ClaudeConexaoStatus } from "@/services/conector-claude/conexao";
import { BotaoComoConectar } from "./botao-como-conectar";
import { CabecalhoSecao } from "./cabecalho-secao";
import { EnderecoCopiavel } from "./endereco-copiavel";
import { PassosNumerados, type Passo } from "./passos-numerados";

const PASSOS_ID = "passos-brainiac";

/** Sem a variável do endereço ou do Client ID, o campo some e o texto do passo fica (decisão #18). */
function passosBrainiac({ endereco, clientId }: ClaudeConexaoStatus["brainiac"]): Passo[] {
  return [
    {
      texto: (
        <>
          No Claude, abra <strong>Customize → Connectors → Add custom connector</strong>.
        </>
      ),
    },
    {
      texto: endereco ? "Cole o endereço:" : "Cole o endereço do Brainiac.",
      bloco: endereco && (
        <EnderecoCopiavel valor={endereco} ariaLabel="Copiar endereço do Brainiac" />
      ),
    },
    {
      texto: (
        <>
          Em <strong>Advanced settings</strong>, informe o Client ID e clique em{" "}
          <strong>Add</strong>
          {clientId ? ":" : "."}
        </>
      ),
      bloco: clientId && (
        <EnderecoCopiavel valor={clientId} ariaLabel="Copiar Client ID do Brainiac" />
      ),
    },
    {
      texto: (
        <>
          Entre com seu e-mail e senha de colaborador Softcom, clique em{" "}
          <strong>Entrar no Brainiac</strong> e depois em <strong>Autorizar acesso</strong>.
        </>
      ),
    },
  ];
}

/** Recomendação do Brainiac: sempre visível, sem status; só os passos se recolhem (decisões #17 e #45). */
export function SecaoBrainiac({ brainiac }: { brainiac: ClaudeConexaoStatus["brainiac"] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <section className="flex flex-col gap-2 border-t border-border-divider pt-6">
      <CabecalhoSecao icone={<BookOpen className="h-4 w-4" />} nome="Brainiac">
        <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
          Recomendado
        </span>
        <BotaoComoConectar
          nome="Brainiac"
          aberto={aberto}
          controla={PASSOS_ID}
          onClick={() => setAberto((v) => !v)}
        />
      </CabecalhoSecao>
      <p className="text-xs text-text-secondary">
        Com ele, o assistente conhece os produtos, os padrões da squad e a skill de planejamento
        (xp-planejar). Se você já conectou, não precisa fazer nada.
      </p>
      {aberto && (
        <div id={PASSOS_ID} className="flex flex-col gap-2 pt-2">
          <PassosNumerados passos={passosBrainiac(brainiac)} />
          <p className="text-xs text-text-secondary">
            Passos para o Claude. O acesso pelo ChatGPT e pelo Codex depende do Brainiac e ainda
            será confirmado.
          </p>
        </div>
      )}
    </section>
  );
}
