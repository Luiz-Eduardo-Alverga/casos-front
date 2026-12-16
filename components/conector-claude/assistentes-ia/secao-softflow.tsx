"use client";

import { useState } from "react";
import { Plug, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  ClaudeConexaoStatus,
  TipoClienteConexao,
} from "@/services/conector-claude/conexao";
import { LogoCliente } from "../logo-cliente";
import { BotaoComoConectar } from "./botao-como-conectar";
import { CabecalhoSecao } from "./cabecalho-secao";
import { ConexaoPill } from "./conexao-pill";
import { InstrucoesSoftflow } from "./instrucoes-softflow";
import { acoesPermitidas, CLIENTES, desdeConexao, usoConexao } from "./utils";

/** Seção Softflow: sempre as quatro linhas, conectadas ou não, com os passos de uma por vez (decisão #45). */
export function SecaoSoftflow({
  data,
  onDesconectar,
}: {
  data: ClaudeConexaoStatus;
  onDesconectar: (tipo: TipoClienteConexao) => void;
}) {
  const [abrindo, setAbrindo] = useState<TipoClienteConexao | null>(null);
  const acoes = acoesPermitidas(data);

  return (
    <section className="flex flex-col gap-2">
      <CabecalhoSecao icone={<Plug className="h-4 w-4" />} nome="Softflow">
        <span className="ml-auto">
          <ConexaoPill quantidade={data.conexoes.length} />
        </span>
      </CabecalhoSecao>

      <ul className="divide-y divide-border-divider rounded-lg border border-border-divider">
        {CLIENTES.map(({ tipo, nome, semConexao }) => {
          const conexao = data.conexoes.find((c) => c.tipo === tipo);
          const aberto = !conexao && abrindo === tipo;
          const passosId = `passos-${tipo}`;
          return (
            <li key={tipo} className="flex flex-col gap-4 p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <LogoCliente tipo={tipo} className="h-9 w-9" />
                <div className="flex min-w-0 flex-[1_1_140px] flex-col">
                  <span className="text-sm font-semibold text-text-primary">{nome}</span>
                  <span
                    className="text-xs text-text-secondary"
                    title={conexao && desdeConexao(conexao)}
                  >
                    {conexao ? (
                      <>
                        <strong className="font-semibold text-panel-badge-fixed">Conectado</strong>{" "}
                        · {usoConexao(conexao)}
                      </>
                    ) : (
                      semConexao
                    )}
                  </span>
                </div>
                {conexao ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDesconectar(tipo)}
                    aria-label={`Desconectar o ${nome}`}
                    title={`Desconectar o ${nome}`}
                    className="ml-auto shrink-0 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive"
                  >
                    <Unplug className="h-4 w-4" />
                  </Button>
                ) : (
                  <BotaoComoConectar
                    nome={nome}
                    aberto={aberto}
                    controla={passosId}
                    onClick={() => setAbrindo(aberto ? null : tipo)}
                  />
                )}
              </div>
              {aberto && (
                <div id={passosId}>
                  <InstrucoesSoftflow tipo={tipo} endereco={data.enderecoConector} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-text-secondary">
        {acoes ? (
          <>
            Seu perfil permite:{" "}
            <strong className="font-semibold text-text-primary">{acoes}</strong>. Vale para todas
            as conexões.
          </>
        ) : (
          "Seu perfil não permite abrir, editar nem anotar casos. Vale para todas as conexões."
        )}
      </p>
    </section>
  );
}
