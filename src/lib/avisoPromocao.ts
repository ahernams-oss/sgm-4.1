// Texto do aviso enviado ao grupo "WhatsApp Diretoria" (Dados da Empresa) quando alguém
// solicita a promoção de um funcionário. Só monta o texto; o envio fica em quem chama.

export interface DadosAvisoPromocao {
  funcionario: string;
  cliente?: string;
  cargoAtual?: string;
  cargoNovo: string;
  salarioAtual?: string;
  salarioNovo?: string;
  /** Data civil no formato AAAA-MM-DD. */
  dataPromocao: string;
  justificativa: string;
  solicitante?: string;
}

function moeda(valor?: string): string {
  const texto = String(valor ?? "").trim();
  if (!texto) return "";
  const n = Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dataBr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function mensagemSolicitacaoPromocao(d: DadosAvisoPromocao): string {
  const atual = moeda(d.salarioAtual);
  const novo = moeda(d.salarioNovo);
  const linhas = [
    "*SOLICITAÇÃO DE PROMOÇÃO DE FUNCIONÁRIO*",
    "",
    `Funcionário: ${d.funcionario}`,
    d.cliente ? `Cliente: ${d.cliente}` : "",
    `Cargo atual: ${d.cargoAtual || "Não informado"}`,
    `Novo cargo: ${d.cargoNovo}`,
    atual ? `Salário atual: ${atual}` : "",
    novo ? `Novo salário: ${novo}` : "",
    `Data da promoção: ${dataBr(d.dataPromocao)}`,
    `Solicitado por: ${d.solicitante || "Não identificado"}`,
    "",
    `Justificativa: ${d.justificativa.trim()}`,
    "",
    "Aguardando aprovação no SGM.",
  ];
  return linhas.filter((l, i) => l !== "" || (i > 0 && linhas[i - 1] !== "")).join("\n");
}
