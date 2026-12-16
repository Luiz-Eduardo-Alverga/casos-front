import { api } from "@/lib/axios";
import type { ConectorSession } from "@/lib/api-db/with-conector-permission";
import type { AuthorizationHeader } from "@/lib/auxiliar/catalogos";
import { criarAnotacao } from "@/lib/casos/criar-anotacao";
import { comTokenDaConexao } from "@/lib/conector-claude/legacy-token";
import type { AnotacaoCasoItem, ProjetoMemoriaItem } from "@/interfaces/projeto-memoria";
import { erroDaApi, linkDoCaso } from "./caso";

const JANELA_REPETICAO_MS = 10 * 60 * 1000;
/** Tolerância para o relógio do legado estar adiantado em relação ao nosso. */
const FOLGA_RELOGIO_MS = 2 * 60 * 1000;

/** Texto do legado com as quebras normalizadas, para comparar. */
export const textoNormalizado = (v: unknown): string =>
  (v == null ? "" : String(v)).replace(/\r\n?/g, "\n").trim();

/** Número do caso só com dígitos (aceita `#104203`); null se não for um número. */
export function numeroDoCaso(registro: string): string | null {
  const id = registro.trim().replace(/^#/, "");
  return /^\d+$/.test(id) ? id : null;
}

/** Lê o caso completo (`GET /projeto-memoria/{id}`); null se não existir. */
export async function lerCaso(
  session: ConectorSession,
  registro: string,
): Promise<ProjetoMemoriaItem | null> {
  try {
    const data = await comTokenDaConexao(session.conexao, async (auth) => {
      const r = await api.get(`/projeto-memoria/${registro}`, { headers: auth });
      return r.data as { data?: ProjetoMemoriaItem };
    });
    return data?.data?.caso ? data.data : null;
  } catch (error) {
    if ((error as { response?: { status?: number } })?.response?.status === 404) return null;
    throw error;
  }
}

/**
 * A anotação mais recente do caso tem o mesmo texto e menos de 10 minutos: é a mesma chamada
 * repetida, e não uma anotação nova. O legado grava a data na hora de São Paulo, sem fuso.
 */
export function anotacaoRepetida(
  anotacoes: AnotacaoCasoItem[] | undefined,
  texto: string,
  agora = Date.now(),
): boolean {
  const ultima = (anotacoes ?? []).reduce<AnotacaoCasoItem | null>(
    (m, a) => (!m || Number(a.sequencia) > Number(m.sequencia) ? a : m),
    null,
  );
  if (!ultima || textoNormalizado(ultima.anotacoes) !== textoNormalizado(texto)) return false;
  const m = String(ultima.data_anotacao ?? "").match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/,
  );
  if (!m) return false;
  const idade = agora - new Date(`${m[1]}T${m[2]}-03:00`).getTime();
  return idade >= -FOLGA_RELOGIO_MS && idade < JANELA_REPETICAO_MS;
}

/** Grava a anotação com as quebras do legado (`\r\n`), como a aba Anotações. */
export async function gravarAnotacao(
  auth: AuthorizationHeader,
  registro: number,
  texto: string,
): Promise<void> {
  await criarAnotacao(auth, {
    registro,
    anotacoes: textoNormalizado(texto).replace(/\n/g, "\r\n"),
  });
}

/** `softflow_anotar_caso`: grava direto, sem prévia (decisão #37). Caso bloqueado aceita. */
export async function anotarCaso(
  session: ConectorSession,
  registro: string,
  texto: string,
): Promise<{ erro: boolean; texto: string }> {
  const id = numeroDoCaso(registro);
  if (!id) return { erro: true, texto: "Informe o número do caso (só dígitos)." };
  if (!textoNormalizado(texto)) return { erro: true, texto: "A anotação está vazia. Informe o texto." };

  const item = await lerCaso(session, id);
  if (!item) return { erro: true, texto: `Caso ${id} não encontrado.` };
  const link = linkDoCaso(id);
  if (anotacaoRepetida(item.caso.anotacoes, texto)) {
    return {
      erro: false,
      texto: `Esta anotação já está no caso ${id} (gravada há menos de 10 minutos); não foi gravada de novo. Link: ${link}`,
    };
  }
  try {
    await comTokenDaConexao(session.conexao, (auth) => gravarAnotacao(auth, Number(id), texto));
  } catch (error) {
    console.error(`[conector-claude] Falha ao anotar o caso ${id}:`, error);
    return {
      erro: true,
      texto: `O Softflow não gravou a anotação: ${erroDaApi(error, "erro ao criar anotação")}.`,
    };
  }
  console.info(
    `[conector-claude] Anotação criada: registro=${id} conexao=${session.conexao.id} app_user=${session.appUser.id}`,
  );
  return { erro: false, texto: `Anotação gravada no caso ${id}. Link: ${link}` };
}
