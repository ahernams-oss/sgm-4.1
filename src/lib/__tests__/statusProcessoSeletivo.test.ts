import { describe, expect, it } from "vitest";
import { statusProcessoSeletivo } from "@/lib/statusProcessoSeletivo";

describe("status do processo seletivo", () => {
  it("mostra cancelado quando a requisição vinculada foi cancelada", () => {
    expect(statusProcessoSeletivo([], "Cancelada")).toBe("cancelado");
    expect(statusProcessoSeletivo([{ etapaAtual: "liberacao" }], "Cancelada")).toBe("cancelado");
  });

  it("mantém em andamento enquanto a requisição não foi cancelada", () => {
    expect(statusProcessoSeletivo([], "Aprovada")).toBe("em_andamento");
    expect(statusProcessoSeletivo([{ etapaAtual: "entrevista_tecnica" }], undefined)).toBe("em_andamento");
    expect(statusProcessoSeletivo([{ etapaAtual: "liberacao" }], "Aprovada")).toBe("liberacao");
  });

  it("preserva concluído quando já houve contratação finalizada", () => {
    expect(statusProcessoSeletivo([{ contratacaoFinalizada: true }], "Cancelada")).toBe("concluido");
  });
});
