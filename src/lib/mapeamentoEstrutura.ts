import type { LocalCliente } from "@/contexts/ClientesContext";

export interface LinhaMapeamento { cliente: string; local: string; pavimento: string; setor: string; }
export interface ClienteEstrutura { nome: string; locais?: LocalCliente[] | null; }

const cmp = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });

/** Preserva a identidade de cada pavimento, mesmo quando as descrições coincidem. */
export function estruturaPorPavimento(clientes: ClienteEstrutura[]) {
  return [...clientes].sort((a, b) => cmp(a.nome, b.nome)).map(cliente => ({
    cliente: cliente.nome || "—",
    locais: [...(cliente.locais ?? [])].sort((a, b) => cmp(a.descricao, b.descricao)).map(local => ({
      local: local.descricao || "—",
      pavimentos: [...(local.pavimentos ?? [])].sort((a, b) => cmp(a.descricao, b.descricao)).map(pavimento => ({
        pavimento: pavimento.descricao || "—",
        setores: [...(pavimento.setores ?? [])].sort((a, b) => cmp(a.descricao, b.descricao)).map(setor => setor.descricao || "—"),
        totalSetores: (pavimento.setores ?? []).length,
      })),
    })),
  }));
}

export interface GrupoEstrutura {
  cliente: string;
  local: string;
  linhas: (LinhaMapeamento & { quantidade: number })[];
  totalSetores: number;
}

/** Conta registros reais, inclusive sem descrição; locais homônimos não são fundidos. */
export function estruturaComContagem(clientes: ClienteEstrutura[]) {
  const grupos: GrupoEstrutura[] = [];
  for (const c of [...clientes].sort((a, b) => cmp(a.nome, b.nome))) {
    const locais = [...(c.locais ?? [])].sort((a, b) => cmp(a.descricao, b.descricao));
    for (const l of locais.length ? locais : [null]) {
      const grupo: GrupoEstrutura = { cliente: c.nome || "—", local: l?.descricao || "—", linhas: [], totalSetores: 0 };
      const pavimentos = [...(l?.pavimentos ?? [])].sort((a, b) => cmp(a.descricao, b.descricao));
      for (const p of pavimentos.length ? pavimentos : [null]) {
        const setores = [...(p?.setores ?? [])].sort((a, b) => cmp(a.descricao, b.descricao));
        for (const s of setores.length ? setores : [null]) {
          const quantidade = s === null ? 0 : 1;
          grupo.linhas.push({ cliente: grupo.cliente, local: grupo.local, pavimento: p?.descricao || "—", setor: s?.descricao || "—", quantidade });
          grupo.totalSetores += quantidade;
        }
      }
      grupos.push(grupo);
    }
  }
  return { grupos, totalSetores: grupos.reduce((total, grupo) => total + grupo.totalSetores, 0) };
}

/** Achata Cliente › Local › Pavimento › Setor; níveis vazios aparecem como "—" para não sumir da lista. */
export function linhasMapeamentoEstrutura(clientes: ClienteEstrutura[]): LinhaMapeamento[] {
  const out: LinhaMapeamento[] = [];
  [...clientes].sort((a, b) => cmp(a.nome || "", b.nome || "")).forEach(c => {
    const cliente = c.nome || "—";
    const locais = [...(c.locais ?? [])].sort((a, b) => cmp(a.descricao || "", b.descricao || ""));
    if (!locais.length) { out.push({ cliente, local: "—", pavimento: "—", setor: "—" }); return; }
    locais.forEach(l => {
      const local = l.descricao || "—";
      const pavs = l.pavimentos ?? [];
      if (!pavs.length) { out.push({ cliente, local, pavimento: "—", setor: "—" }); return; }
      pavs.forEach(p => {
        const pavimento = p.descricao || "—";
        const sets = [...(p.setores ?? [])].sort((a, b) => cmp(a.descricao || "", b.descricao || ""));
        if (!sets.length) { out.push({ cliente, local, pavimento, setor: "—" }); return; }
        sets.forEach(s => out.push({ cliente, local, pavimento, setor: s.descricao || "—" }));
      });
    });
  });
  return out;
}
