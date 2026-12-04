import { describe, expect, it } from "vitest";
import type { PlanoAtividade, PlanoExecucao, PlanoManutencao } from "@/contexts/PlanosManutencaoContext";
import { resumirDashboardPlm } from "./dashboardPlm";

const planos = [{ id: "p1", titulo: "Preventiva", status: "Ativo" }, { id: "p2", titulo: "Inspeção", status: "Suspenso" }] as PlanoManutencao[];
const atividades = [
  { id: "a1", plano_id: "p1", status: "Em Dia", proxima_execucao: "2026-12-03" },
  { id: "a2", plano_id: "p1", status: "Pendente", proxima_execucao: "2026-12-04" },
  { id: "a3", plano_id: "p1", status: "Concluída", proxima_execucao: "2026-12-01" },
  { id: "a4", plano_id: "p2", status: "Pendente", proxima_execucao: "2026-12-11" },
  { id: "a5", plano_id: "p2", status: "Pendente", proxima_execucao: "2026-12-12" },
  { id: "a6", plano_id: "outro", status: "Atrasada", proxima_execucao: "2026-12-01" },
] as PlanoAtividade[];
const execucoes = [
  { id: "e1", plano_id: "p1", data_execucao: "2026-11-30", percentual_conformidade: 50 },
  { id: "e2", plano_id: "p1", data_execucao: "2026-12-01", percentual_conformidade: 80 },
  { id: "e3", plano_id: "p2", data_execucao: "2026-12-04", percentual_conformidade: 100 },
  { id: "e4", plano_id: "outro", data_execucao: "2026-12-04", percentual_conformidade: 0 },
] as PlanoExecucao[];

describe("Dashboard PLM", () => {
  it("conta apenas registros dos planos visíveis", () => {
    const r = resumirDashboardPlm(planos.slice(0, 1), atividades, execucoes, "2026-12-04");
    expect(r.atividades).toHaveLength(3); expect(r.execucoes).toHaveLength(2); expect(r.porPlano).toHaveLength(1);
    expect(resumirDashboardPlm([], atividades, execucoes, "2026-12-04").execucoes).toHaveLength(0);
  });
  it("classifica atraso sem incluir concluídas e conta próximos sete dias inclusive", () => {
    const r = resumirDashboardPlm(planos, atividades, execucoes, "2026-12-04");
    expect(r.atrasadas.map(a => a.id)).toEqual(["a1"]); expect(r.proximas.map(a => a.id)).toEqual(["a2", "a4"]);
  });
  it("aplica período apenas às execuções e calcula média e série mensal", () => {
    const r = resumirDashboardPlm(planos, atividades, execucoes, "2026-12-04", "2026-12-01", "2026-12-04");
    expect(r.execucoes).toHaveLength(2); expect(r.conformidade).toBe(90); expect(r.atividades).toHaveLength(5);
    expect(r.meses).toEqual([{ mes: "12/2026", quantidade: 2 }]);
  });
  it("mantém meses sem execução e não inventa conformidade para conjunto vazio", () => {
    const r = resumirDashboardPlm(planos, [], [], "2026-12-04", "2026-11-01", "2026-12-04");
    expect(r.conformidade).toBeNull(); expect(r.meses).toEqual([{ mes: "11/2026", quantidade: 0 }, { mes: "12/2026", quantidade: 0 }]);
  });
});