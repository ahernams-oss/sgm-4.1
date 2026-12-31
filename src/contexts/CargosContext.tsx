import { contextoEstavel } from "@/lib/contextoEstavel";
import { entrevistadoresDoCargo, type EntrevistadorCargo } from "@/lib/entrevistadoresCargo";
import { createContext, useContext, ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAll, insertRow, updateRow, deleteRow } from "@/lib/supabaseHelper";
import { useProviderGate, useActivateProvider } from "@/lib/providerGate";

export interface SalarioDataBase { id: string; valor: string; dataBase: string; }
export interface AnexoCargo { id: string; nome: string; url: string; tipo: string; }
export interface NrCargo { id: string; numero: string; descricao: string; }
export interface EpiPadraoCargo { id: string; epiCatalogoId: string; descricao: string; ca: string; quantidade: number; }

export interface Cargo {
  id: string; nome: string; cbo: string; descricao: string; salario: string;
  nivel: string; dataBaseSalario: string; salarios: SalarioDataBase[];
  missao: string; responsabilidades: string; perfilCompetencias: string;
  anexos: AnexoCargo[]; nrs: NrCargo[]; episPadrao: EpiPadraoCargo[];
  entrevistadorFuncionarioId?: string; entrevistadorNome?: string;
  /** Todos os funcionários que entrevistam para o cargo; o primeiro espelha os dois campos acima. */
  entrevistadores?: EntrevistadorCargo[];
  /** false = cargo desabilitado (fora das listas de escolha da Requisição de Pessoal). */
  ativo?: boolean;
}

interface CargosContextType {
  cargos: Cargo[]; addCargo: (cargo: Omit<Cargo, "id">) => void;
  updateCargo: (id: string, cargo: Partial<Omit<Cargo, "id">>) => void;
  deleteCargo: (id: string) => void;
}

const CargosContext = contextoEstavel<CargosContextType | undefined>("CargosContext:CargosContext", undefined);

const rowToCargo = (r: any): Cargo => ({
  id: r.id, nome: r.nome ?? "", cbo: r.cbo ?? "", descricao: r.descricao ?? "",
  salario: r.salario ?? "", nivel: r.nivel ?? "", dataBaseSalario: r.data_base_salario ?? "",
  salarios: r.salarios ?? [], missao: r.missao ?? "", responsabilidades: r.responsabilidades ?? "",
  perfilCompetencias: r.perfil_competencias ?? "", anexos: r.anexos ?? [], nrs: r.nrs ?? [],
  episPadrao: r.epis_padrao ?? [],
  entrevistadorFuncionarioId: r.entrevistador_funcionario_id ?? "", entrevistadorNome: r.entrevistador_nome ?? "",
  entrevistadores: entrevistadoresDoCargo({ entrevistadores: r.entrevistadores, entrevistadorFuncionarioId: r.entrevistador_funcionario_id, entrevistadorNome: r.entrevistador_nome }),
  ativo: r.ativo !== false,
});

const cargoToRow = (c: Omit<Cargo, "id">) => { const ents = entrevistadoresDoCargo(c); return ({
  nome: c.nome, cbo: c.cbo, descricao: c.descricao, salario: c.salario,
  nivel: c.nivel, data_base_salario: c.dataBaseSalario, salarios: c.salarios as any,
  missao: c.missao, responsabilidades: c.responsabilidades,
  perfil_competencias: c.perfilCompetencias, anexos: c.anexos as any, nrs: c.nrs as any,
  epis_padrao: (c.episPadrao ?? []) as any,
  entrevistador_funcionario_id: ents[0]?.id || null,
  entrevistador_nome: ents[0]?.nome || null,
  entrevistadores: ents as any,
  ativo: c.ativo !== false,
}); };

const QK = ["cargos"] as const;

export function CargosProvider({ children }: { children: ReactNode }) {
  const __active = useProviderGate("Cargos");
  const queryClient = useQueryClient();

  const { data: cargos = [] } = useQuery({
    enabled: __active,
    queryKey: QK,
    queryFn: async () => {
      const data = await fetchAll("cargos", "nome");
      return data.map(rowToCargo) as Cargo[];
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: QK });

  const addCargo = async (cargo: Omit<Cargo, "id">) => {
    await insertRow("cargos", cargoToRow(cargo));
    await invalidate();
  };

  const updateCargo = async (id: string, data: Partial<Omit<Cargo, "id">>) => {
    const current = cargos.find(c => c.id === id);
    if (!current) return;
    const merged = { ...current, ...data };
    const { id: _, ...rest } = merged;
    await updateRow("cargos", id, cargoToRow(rest));
    await invalidate();
  };

  const deleteCargo = async (id: string) => {
    await deleteRow("cargos", id);
    await invalidate();
  };

  return (
    <CargosContext.Provider value={{ cargos, addCargo, updateCargo, deleteCargo }}>
      {children}
    </CargosContext.Provider>
  );
}

export function useCargos() {
  useActivateProvider("Cargos");
  const ctx = useContext(CargosContext);
  if (!ctx) throw new Error("useCargos must be used within CargosProvider");
  return ctx;
}
