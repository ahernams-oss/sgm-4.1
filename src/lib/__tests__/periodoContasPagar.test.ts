import { describe, expect, it } from "vitest";
import { periodoContasPagar, venceNoPeriodo } from "../periodoContasPagar";

const hoje = new Date(2026, 11, 17); // 17/12/2026

describe("período padrão de Contas a Pagar", () => {
  it("sem filtro de data mostra somente os lançamentos do mês atual", () => {
    const p = periodoContasPagar("", "", hoje);
    expect(p).toEqual({ inicio: "2026-12-01", fim: "2026-12-31", mesAtual: true });
    expect(venceNoPeriodo("2026-12-16", p)).toBe(true);
    expect(venceNoPeriodo("2026-11-30", p)).toBe(false);
    expect(venceNoPeriodo("2027-01-15", p)).toBe(false);
  });

  it("períodos anteriores aparecem ao usar o filtro de data", () => {
    const p = periodoContasPagar("2026-10-01", "2026-11-30", hoje);
    expect(p.mesAtual).toBe(false);
    expect(venceNoPeriodo("2026-11-30", p)).toBe(true);
    expect(venceNoPeriodo("2026-12-16", p)).toBe(false);
  });

  it("só a data inicial informada não limita o fim ao mês atual", () => {
    const p = periodoContasPagar("2026-10-01", "", hoje);
    expect(venceNoPeriodo("2027-02-14", p)).toBe(true);
    expect(venceNoPeriodo("2026-09-30", p)).toBe(false);
  });

  it("usa o último dia correto do mês", () => {
    expect(periodoContasPagar("", "", new Date(2027, 1, 10)).fim).toBe("2027-02-28");
  });
});
