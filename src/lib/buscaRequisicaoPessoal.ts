// Pesquisa livre da grade de Requisição de Pessoal: apenas apresentação,
// nunca altera os registros. Todos os termos digitados precisam aparecer.

export interface RequisicaoPesquisavel {
  numero?: number | null;
  dataCriacao?: string;
  unidade?: string;
  cargoNome?: string;
  jornada?: string;
  origemVaga?: string;
  nomeSubstituido?: string;
  matricula?: string;
  solicitante?: string;
  aprovadoPor?: string;
  status?: string;
}

export function normalizarBuscaRP(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// "#12", "rp-12", "rp12", "nº 12" e "0012" indicam o número exato da requisição.
const PREFIXO_NUMERO = /^(?:#|n[ºo°.]*|rp[-\s.]*)+(\d+)$/;

function termoCombina(termo: string, numero: string, texto: string): boolean {
  const comPrefixo = PREFIXO_NUMERO.exec(termo);
  if (comPrefixo) return numero !== "" && numero === String(Number(comPrefixo[1]));
  if (/^\d+$/.test(termo)) {
    const semZeros = String(Number(termo));
    if (numero !== "" && numero.includes(semZeros)) return true;
  }
  return texto.includes(termo);
}

export function filtrarRequisicoesPessoal<T extends RequisicaoPesquisavel>(itens: T[], busca: string): T[] {
  const termos = normalizarBuscaRP(busca.replace(/\brp\s+(?=\d)/gi, "rp-")).split(" ").filter(Boolean);
  if (termos.length === 0) return itens;
  return itens.filter((r) => {
    const numero = r.numero ? String(r.numero) : "";
    const texto = normalizarBuscaRP(
      [
        r.dataCriacao, r.unidade, r.cargoNome, r.jornada, r.origemVaga, r.nomeSubstituido,
        r.matricula, r.solicitante, r.aprovadoPor, r.status,
      ].filter(Boolean).join(" "),
    );
    return termos.every((t) => termoCombina(t, numero, texto));
  });
}
