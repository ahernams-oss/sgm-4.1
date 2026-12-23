/**
 * Quem aprovou a Ordem de Compra é quem aprovou a cotação de origem (gravado pelo banco
 * na aprovação), não quem emitiu a ordem na confirmação de valores.
 */
export interface AprovacaoOrdem {
  nome: string;
  /** Data e hora da aprovação da cotação (ISO), quando registrada. */
  em: string | null;
}

interface CotacaoComAprovador {
  aprovadoPor?: string | null;
  aprovadoEm?: string | null;
}

export function aprovacaoDaOrdem(cotacao: CotacaoComAprovador | null | undefined): AprovacaoOrdem | null {
  const nome = (cotacao?.aprovadoPor ?? "").trim();
  return nome ? { nome, em: cotacao?.aprovadoEm || null } : null;
}

const normalizar = (nome: string | null | undefined) =>
  (nome ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Papel de quem assinou a ordem: "Aprovador" só quando é a mesma pessoa que aprovou a cotação
 * (ou quando a cotação não tem aprovador registrado); senão é quem emitiu a ordem.
 */
export function papelAssinaturaOrdem(signatarioNome: string | null | undefined, aprovacao: AprovacaoOrdem | null): "Aprovador" | "Emitente" {
  if (!aprovacao) return "Aprovador";
  return normalizar(signatarioNome) === normalizar(aprovacao.nome) ? "Aprovador" : "Emitente";
}

/** "Fulano em 21/12/2026 20:19", no horário de Brasília. */
export function textoAprovacaoOrdem(aprovacao: AprovacaoOrdem): string {
  if (!aprovacao.em) return aprovacao.nome;
  const d = new Date(aprovacao.em);
  if (Number.isNaN(d.getTime())) return aprovacao.nome;
  const quando = d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");
  return `${aprovacao.nome} em ${quando}`;
}
