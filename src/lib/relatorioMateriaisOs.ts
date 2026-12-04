import type { OrdemServico } from "@/contexts/OrdensServicoContext";

export interface MaterialRanking {
  grupo: string; codigo: string; descricao: string; unidade: string;
  categoria: string; quantidade: number; ordens: number; valor: number;
}

/** Categoria = prefixo alfabético do código (AD, MAT, IT...). */
export const categoriaMaterial = (codigo: string) =>
  (String(codigo || "").trim().match(/^[A-Za-z]+/)?.[0] || "SEM CATEGORIA").toUpperCase();

type Agrupar = "geral" | "local" | "setor" | "categoria" | "unidade";

const unidadeMaterial = (unidade: string) =>
  unidade.trim().toLowerCase().replace(/²/g, "2").replace(/³/g, "3") || "SEM UNIDADE";

export function rankingMateriais(ordens: OrdemServico[], agrupar: Agrupar): MaterialRanking[] {
  const mapa = new Map<string, MaterialRanking & { os: Set<string> }>();
  for (const o of ordens) {
    for (const m of [...(o.materiais || []), ...(o.materiaisEstoque || [])]) {
      const qtd = Number(m.quantidade) || 0;
      if (qtd <= 0) continue;
      const codigo = String(m.codigo || "").trim();
      const categoria = categoriaMaterial(codigo);
      const unidade = unidadeMaterial(String(m.unidade || ""));
      const grupo = agrupar === "local" ? (o.localDescricao || "SEM LOCAL")
        : agrupar === "setor" ? (o.setorDescricao || "SEM SETOR")
        : agrupar === "categoria" ? categoria
        : agrupar === "unidade" ? unidade : "";
      const chaveMat = (codigo || String(m.descricao || "")).toUpperCase();
      const k = `${grupo}|${chaveMat}`;
      const atual = mapa.get(k) || { grupo, codigo, descricao: m.descricao || "", unidade: agrupar === "unidade" ? unidade : m.unidade || "", categoria, quantidade: 0, ordens: 0, valor: 0, os: new Set<string>() };
      atual.quantidade += qtd;
      atual.valor += Number(m.valorTotal) || 0;
      atual.os.add(o.id);
      mapa.set(k, atual);
    }
  }
  const lista = Array.from(mapa.values()).map(({ os, ...r }) => ({ ...r, ordens: os.size }));
  const totalGrupo = new Map<string, number>();
  lista.forEach(r => totalGrupo.set(r.grupo, (totalGrupo.get(r.grupo) || 0) + r.quantidade));
  return lista.sort((a, b) =>
    (agrupar === "unidade" ? 0 : (totalGrupo.get(b.grupo) ?? 0) - (totalGrupo.get(a.grupo) ?? 0)) || a.grupo.localeCompare(b.grupo, "pt-BR")
    || b.quantidade - a.quantidade || a.descricao.localeCompare(b.descricao, "pt-BR"));
}
