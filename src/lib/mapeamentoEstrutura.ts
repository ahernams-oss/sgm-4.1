import type { LocalCliente } from "@/contexts/ClientesContext";

export interface LinhaMapeamento { cliente: string; local: string; pavimento: string; setor: string; }
export interface ClienteEstrutura { nome: string; locais?: LocalCliente[] | null; }

const cmp = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });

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
