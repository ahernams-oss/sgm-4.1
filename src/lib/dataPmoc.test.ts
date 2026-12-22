import { describe, expect, it } from "vitest";
import { dataPmoc, periodoPmoc } from "./dataPmoc";

describe("datas do PMOC", () => {
  it("mostra a vigência no formato brasileiro", () => {
    expect(periodoPmoc("2026-09-01", "2028-09-01")).toBe("01/09/2026 a 01/09/2028");
  });
  it("não desloca o dia quando a data vem com hora", () => {
    expect(dataPmoc("2026-09-01T00:00:00+00:00")).toBe("01/09/2026");
  });
  it("sem data mostra traço e texto fora do padrão fica como está", () => {
    expect(dataPmoc("")).toBe("-");
    expect(dataPmoc(null)).toBe("-");
    expect(dataPmoc("01/09/2026")).toBe("01/09/2026");
    expect(periodoPmoc("2026-09-01", "")).toBe("-");
  });
});
