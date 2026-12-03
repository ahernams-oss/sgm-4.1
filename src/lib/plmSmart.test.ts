import { describe, expect, it } from "vitest";
import { atividadePlmAtrasada, buscarPlm, proximaExecucaoPlm } from "./plmSmart";

describe("Operação PLM", () => {
  it("pesquisa palavras sem acentos ou distinção de caixa", () => {
    expect(buscarPlm("Inspeção elétrica — Jardim Botânico", "BOTANICO inspecao")).toBe(true);
    expect(buscarPlm("Inspeção elétrica", "hidraulica")).toBe(false);
  });
  it("identifica vencidas sem classificar concluídas como atrasadas", () => {
    expect(atividadePlmAtrasada({ status: "Em Dia", proxima_execucao: "2026-12-02" }, "2026-12-03")).toBe(true);
    expect(atividadePlmAtrasada({ status: "Concluída", proxima_execucao: "2026-12-02" }, "2026-12-03")).toBe(false);
    expect(atividadePlmAtrasada({ status: "Pendente", proxima_execucao: "2026-12-03" }, "2026-12-03")).toBe(false);
  });
  it("mantém os intervalos do plano convencional", () => {
    expect(proximaExecucaoPlm("2026-12-03", "Mensal")).toBe("2027-01-02");
    expect(proximaExecucaoPlm("2026-12-03", "Semanal")).toBe("2026-12-10");
    expect(proximaExecucaoPlm("", "Mensal")).toBe("");
  });
});