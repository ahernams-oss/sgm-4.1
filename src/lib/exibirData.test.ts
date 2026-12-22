import { describe, expect, it } from "vitest";
import { exibirCompetencia, exibirData, exibirPeriodo } from "./exibirData";

describe("exibição de datas", () => {
  it("mostra a vigência no formato brasileiro", () => {
    expect(exibirPeriodo("2026-09-01", "2028-09-01")).toBe("01/09/2026 a 01/09/2028");
  });
  it("não desloca o dia quando a data vem à meia-noite", () => {
    expect(exibirData("2026-09-01T00:00:00+00:00")).toBe("01/09/2026");
    expect(exibirData("2026-09-01 00:00:00")).toBe("01/09/2026");
  });
  it("com hora, mostra o horário de Brasília", () => {
    expect(exibirData("2026-09-01T15:30:00Z")).toBe("01/09/2026 12:30");
    expect(exibirData("2026-09-01T15:30")).toBe("01/09/2026 15:30");
  });
  it("sem data mostra o vazio pedido e texto fora do padrão fica como está", () => {
    expect(exibirData("")).toBe("-");
    expect(exibirData(null, "—")).toBe("—");
    expect(exibirData("01/09/2026")).toBe("01/09/2026");
    expect(exibirData("Mês 1")).toBe("Mês 1");
    expect(exibirPeriodo("2026-09-01", "")).toBe("-");
  });
  it("competência sai como mês/ano", () => {
    expect(exibirCompetencia("2026-09-01")).toBe("09/2026");
  });
});
