import { createContext, useContext, type Context, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { carregarPorFaixasId, insertRow, updateRow, deleteRow } from "@/lib/supabaseHelper";
import { useProviderGate, useActivateProvider } from "@/lib/providerGate";

export type TipoSco = "SCO" | "SINAPI" | "EMOP" | "Mao-de-obra";
export const tiposSco: TipoSco[] = ["SCO", "SINAPI", "EMOP", "Mao-de-obra"];

// Aceita o tipo vindo de planilha em qualquer grafia ("mao de obra", "MÃO-DE-OBRA") sem criar um valor novo.
const chaveTipoSco = (v: string) => v
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[\s_-]+/g, "");
const tiposPorChave = new Map(tiposSco.map((t) => [chaveTipoSco(t), t]));

export function normalizarTipoSco(valor: string | null | undefined): TipoSco {
  const chave = chaveTipoSco(String(valor ?? "").trim());
  return (chave && tiposPorChave.get(chave)) || "SCO";
}

export interface Sco { id: string; codSco: string; descricaoSco: string; unidade: string; tipo: TipoSco; familia: string; }

export const emptyScoForm: Omit<Sco, "id"> = { codSco: "", descricaoSco: "", unidade: "", tipo: "SCO", familia: "" };

interface ScoContextType {
  scos: Sco[]; addSco: (s: Omit<Sco, "id">) => void;
  updateSco: (id: string, s: Partial<Omit<Sco, "id">>) => void;
  deleteSco: (id: string) => void;
}

// Mantém a mesma identidade do contexto quando a tela é atualizada em desenvolvimento.
const contextScope = globalThis as typeof globalThis & { __sgmScoContext?: Context<ScoContextType | undefined> };
const ScoContext = contextScope.__sgmScoContext ??= createContext<ScoContextType | undefined>(undefined);
const QK = ["scos"] as const;

const rowToSco = (r: any): Sco => ({
  id: r.id, codSco: r.cod_sco ?? "", descricaoSco: r.descricao_sco ?? "",
  unidade: r.unidade ?? "", tipo: r.tipo ?? "SCO", familia: r.familia ?? "",
});

const scoToRow = (s: Omit<Sco, "id">) => ({
  cod_sco: s.codSco, descricao_sco: s.descricaoSco, unidade: s.unidade, tipo: s.tipo,
});

export function ScoProvider({ children }: { children: ReactNode }) {
  const __active = useProviderGate("Sco");
  const qc = useQueryClient();
  const { data: scos = [] } = useQuery({
    enabled: __active,
    queryKey: QK,
    queryFn: async () => (await carregarPorFaixasId("scos", "id, cod_sco, descricao_sco, unidade, tipo, familia"))
      .sort((a, b) => String(a.cod_sco ?? "").localeCompare(String(b.cod_sco ?? "")) || String(a.id).localeCompare(String(b.id)))
      .map(rowToSco),
    // Tabela grande e de baixa mudança (importação mensal): só recarrega ao salvar/importar ou após 1 h.
    staleTime: 60 * 60 * 1000, gcTime: 2 * 60 * 60 * 1000,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: QK });

  const addSco = async (s: Omit<Sco, "id">) => { await insertRow("scos", scoToRow(s)); invalidate(); };
  const updateSco = async (id: string, data: Partial<Omit<Sco, "id">>) => {
    const current = scos.find(s => s.id === id);
    if (!current) return;
    const merged = { ...current, ...data };
    const { id: _, ...rest } = merged;
    await updateRow("scos", id, scoToRow(rest));
    invalidate();
  };
  const deleteSco = async (id: string) => { await deleteRow("scos", id); invalidate(); };

  return (
    <ScoContext.Provider value={{ scos, addSco, updateSco, deleteSco }}>
      {children}
    </ScoContext.Provider>
  );
}

export function useSco() {
  useActivateProvider("Sco");
  const ctx = useContext(ScoContext);
  if (!ctx) throw new Error("useSco must be used within ScoProvider");
  return ctx;
}
