import { describe, expect, it } from "vitest";
import { conteudoAssinaturaTermo, erroAssinaturaTermo, idsFerramentasDoVinculo } from "@/lib/termoFerramentas";

describe("erroAssinaturaTermo", () => {
  it("permite assinar termo ativo ainda não assinado", () => {
    expect(erroAssinaturaTermo({ status: "Ativo", assinado_em: null })).toBeNull();
  });
  it("não permite assinar duas vezes", () => {
    expect(erroAssinaturaTermo({ status: "Ativo", assinado_em: "2026-12-27T20:00:00Z" })).toBe("Termo já assinado.");
  });
  it("não permite assinar depois da devolução", () => {
    expect(erroAssinaturaTermo({ status: "Devolvido", assinado_em: null })).toBe("As ferramentas deste termo já foram devolvidas.");
  });
  it("recusa termo inexistente", () => {
    expect(erroAssinaturaTermo(null)).toBe("Termo não encontrado.");
  });
});

describe("conteudoAssinaturaTermo", () => {
  const base = { vinculoId: "v1", funcionarioId: "f1", cpf: "11122233344", dataVinculo: "2026-12-22", assinadoEm: "2026-12-27T20:00:00Z", ip: "1.2.3.4", dispositivo: "x" };
  it("independe da ordem das ferramentas e muda quando a lista muda", () => {
    const a = conteudoAssinaturaTermo({ ...base, ferramentasIds: ["b", "a"] });
    expect(a).toBe(conteudoAssinaturaTermo({ ...base, ferramentasIds: ["a", "b"] }));
    expect(a).not.toBe(conteudoAssinaturaTermo({ ...base, ferramentasIds: ["a"] }));
  });
});

describe("idsFerramentasDoVinculo", () => {
  it("usa a lista e cai para a ferramenta única dos vínculos antigos", () => {
    expect(idsFerramentasDoVinculo({ ferramentas_ids: ["a", "b"], ferramenta_id: "a" })).toEqual(["a", "b"]);
    expect(idsFerramentasDoVinculo({ ferramentas_ids: null, ferramenta_id: "z" })).toEqual(["z"]);
  });
});
