import { describe, expect, it } from "vitest";
import { podeExcluirCartaoCesta } from "@/lib/cestaNatal";

describe("exclusão individual de cartão de cesta", () => {
  it("permite excluir um pendente sem exigir o cargo de Diretor", () => {
    expect(podeExcluirCartaoCesta(null, false)).toBe(true);
    expect(podeExcluirCartaoCesta(null, true)).toBe(true);
  });

  it("mantém a exclusão de entregues exclusiva do Diretor", () => {
    expect(podeExcluirCartaoCesta("2026-12-17T11:00:00Z", false)).toBe(false);
    expect(podeExcluirCartaoCesta("2026-12-17T11:00:00Z", true)).toBe(true);
  });
});