import { describe, expect, it } from "vitest";
import { secoesDashboardPlm } from "./exportDashboardPlm";
import { resumirDashboardPlm } from "./dashboardPlm";
import type { PlanoManutencao, PlanoAtividade, PlanoExecucao } from "@/contexts/PlanosManutencaoContext";

describe("Exportação Dashboard PLM", () => {
  it("exporta todos os planos filtrados, sem limitar à paginação", () => {
    const planos = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, titulo: `Plano ${i}`, status: "Ativo", cliente_nome: "Cliente", vigencia_inicio: "", vigencia_fim: "" })) as PlanoManutencao[];
    const resumo = resumirDashboardPlm(planos, [], [], "2026-12-04");
    const secoes = secoesDashboardPlm({ planos, resumo, hoje: "2026-12-04", filtros: [] });
    expect(secoes.find(s => s.nome === "Planos")?.linhas).toHaveLength(12);
    expect(secoes.find(s => s.nome === "Indicadores")?.linhas[0]?.[1]).toBe(12);
  });
  it("mantém período das execuções e exclui registros de outros planos", () => {
    const planos = [{ id: "p1", titulo: "Plano", status: "Ativo", cliente_nome: "Cliente", vigencia_inicio: "", vigencia_fim: "" }] as PlanoManutencao[];
    const atividades = [{ id: "a1", plano_id: "p1", descricao: "Inspeção", status: "Pendente", proxima_execucao: "2026-12-04", ultima_execucao: "" }] as PlanoAtividade[];
    const execucoes = [{ plano_id: "p1", atividade_id: "a1", data_execucao: "2026-12-04", percentual_conformidade: 80 }, { plano_id: "p2", data_execucao: "2026-12-04" }, { plano_id: "p1", data_execucao: "2026-11-01" }] as PlanoExecucao[];
    const resumo = resumirDashboardPlm(planos, atividades, execucoes, "2026-12-04", "2026-12-01", "2026-12-04");
    const s = secoesDashboardPlm({ planos, resumo, hoje: "2026-12-04", filtros: [] });
    expect(s.find(s => s.nome === "Execuções")?.linhas).toHaveLength(1);
    expect(s.find(s => s.nome === "Atividades")?.linhas).toHaveLength(1);
    expect(s.find(s => s.nome === "Indicadores")?.linhas.at(-1)?.[1]).toBe("80%");
  });
});