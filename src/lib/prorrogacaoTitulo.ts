type Titulo = { status: string; data_vencimento: string; observacao?: string };

export function podeProrrogarTitulo(status: string, podeEditar: boolean): boolean {
  return podeEditar && (status === "aberta" || status === "parcial");
}

export function dadosProrrogacaoTitulo(titulo: Titulo, novaData: string, email: string, justificativa: string, agora = new Date()) {
  if (!podeProrrogarTitulo(titulo.status, true)) throw new Error("Somente títulos abertos ou parcialmente pagos podem ser prorrogados.");
  const data = new Date(`${novaData}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(novaData) || !Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== novaData) {
    throw new Error("Informe uma data de vencimento válida.");
  }
  if (novaData <= titulo.data_vencimento) throw new Error("O novo vencimento deve ser posterior ao vencimento atual.");
  const formatar = (valor: string) => valor.split("-").reverse().join("/");
  const registro = `[PRORROGAÇÃO ${agora.toLocaleString("pt-BR")}: ${formatar(titulo.data_vencimento)} → ${formatar(novaData)}; autorizado por ${email}] ${justificativa}`;
  return { data_vencimento: novaData, observacao: [titulo.observacao, registro].filter(Boolean).join("\n") };
}