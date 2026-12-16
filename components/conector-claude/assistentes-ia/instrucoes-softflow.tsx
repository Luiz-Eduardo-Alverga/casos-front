import type { TipoClienteConexao } from "@/services/conector-claude/conexao";
import { EnderecoCopiavel } from "./endereco-copiavel";
import { PassosNumerados, type Passo } from "./passos-numerados";

const PASSO_SENHA: Passo = {
  texto: (
    <>
      Confira seus dados no Softflow, digite sua senha e clique em{" "}
      <strong>Permitir acesso</strong>.
    </>
  ),
};

interface Instrucoes {
  passos: Passo[];
  nota?: string;
}

/** Passos de cada cliente, com o que copiar dentro do passo que o usa (decisão #26). */
const INSTRUCOES: Record<TipoClienteConexao, (endereco: string) => Instrucoes> = {
  claude: (endereco) => ({
    passos: [
      {
        texto: (
          <>
            No Claude, abra <strong>Customize → Connectors</strong> e clique em{" "}
            <strong>Add custom connector</strong>.
          </>
        ),
      },
      {
        texto: (
          <>
            Cole o endereço e clique em <strong>Add</strong>:
          </>
        ),
        bloco: <EnderecoCopiavel valor={endereco} ariaLabel="Copiar endereço do Softflow" />,
      },
      PASSO_SENHA,
    ],
    nota: "Funciona em contas Pro e Max. No plano Free, o Claude aceita só um conector personalizado.",
  }),
  "claude-code": (endereco) => ({
    passos: [
      {
        texto: "No terminal, rode o comando:",
        bloco: (
          <>
            <EnderecoCopiavel
              valor={`claude mcp add --transport http softflow ${endereco}`}
              ariaLabel="Copiar comando do Claude Code"
            />
            <p className="text-xs text-text-secondary">
              Adicione{" "}
              <strong className="font-semibold text-text-primary">--scope user</strong> para valer
              em todos os projetos.
            </p>
          </>
        ),
      },
      {
        texto: (
          <>
            No Claude Code, digite <strong>/mcp</strong>, escolha <strong>softflow</strong> e{" "}
            <strong>Authenticate</strong>.
          </>
        ),
      },
      PASSO_SENHA,
    ],
  }),
  // Nomes do menu pela página atual da OpenAI, não pelo protótipo (decisão #48).
  chatgpt: (endereco) => ({
    passos: [
      {
        texto: (
          <>
            No ChatGPT pela web, abra <strong>Plugins</strong>, clique em <strong>+</strong> e em{" "}
            <strong>Add custom MCP server</strong>.
          </>
        ),
      },
      {
        texto: (
          <>
            Dê o nome Softflow, cole o endereço e escolha <strong>OAuth</strong>:
          </>
        ),
        bloco: <EnderecoCopiavel valor={endereco} ariaLabel="Copiar endereço do Softflow" />,
      },
      {
        texto: (
          <>
            Marque <strong>I understand and want to continue</strong>, clique em{" "}
            <strong>Create as a plugin</strong> e instale o plugin.
          </>
        ),
      },
      PASSO_SENHA,
    ],
    nota: "Depende do plano do ChatGPT. Em contas de empresa, um administrador pode precisar liberar.",
  }),
  codex: (endereco) => ({
    passos: [
      {
        texto: "No terminal, adicione o Softflow:",
        bloco: (
          <EnderecoCopiavel
            valor={`codex mcp add softflow --url ${endereco}`}
            ariaLabel="Copiar comando para adicionar no Codex"
          />
        ),
      },
      {
        texto: "Faça o login:",
        bloco: (
          <EnderecoCopiavel
            valor="codex mcp login softflow"
            ariaLabel="Copiar comando de login do Codex"
          />
        ),
      },
      PASSO_SENHA,
    ],
    nota: "Vale também para a extensão do editor e o app de desktop do ChatGPT, que usam a mesma configuração.",
  }),
};

export function InstrucoesSoftflow({
  tipo,
  endereco,
}: {
  tipo: TipoClienteConexao;
  endereco: string;
}) {
  const { passos, nota } = INSTRUCOES[tipo](endereco);
  return (
    <div className="flex flex-col gap-2">
      <PassosNumerados passos={passos} />
      {nota && <p className="text-xs text-text-secondary">{nota}</p>}
    </div>
  );
}
