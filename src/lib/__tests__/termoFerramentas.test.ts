import { describe, expect, it } from "vitest";
import { conteudoAssinaturaEntrega, conteudoAssinaturaTermo, erroAssinaturaEntrega, erroAssinaturaTermo, erroEdicaoVinculo, idsFerramentasDoVinculo } from "@/lib/termoFerramentas";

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

describe("erroAssinaturaEntrega", () => {
  it("permite assinar a entrega de termo ativo, mesmo já assinado pelo funcionário", () => {
    expect(erroAssinaturaEntrega({ status: "Ativo", entrega_assinado_em: null })).toBeNull();
  });
  it("não permite assinar a entrega duas vezes", () => {
    expect(erroAssinaturaEntrega({ status: "Ativo", entrega_assinado_em: "2026-12-27T20:00:00Z" })).toBe("A entrega deste termo já foi assinada.");
  });
  it("não permite assinar a entrega depois da devolução", () => {
    expect(erroAssinaturaEntrega({ status: "Devolvido", entrega_assinado_em: null })).toBe("As ferramentas deste termo já foram devolvidas.");
  });
  it("gera conteúdo diferente do da assinatura do funcionário e por signatário", () => {
    const base = { vinculoId: "v1", funcionarioId: "f1", ferramentasIds: ["b", "a"], dataVinculo: "2026-12-22", assinadoEm: "2026-12-27T20:00:00Z", ip: "1.2.3.4" };
    const a = conteudoAssinaturaEntrega({ ...base, usuarioId: "u1" });
    expect(a).not.toBe(conteudoAssinaturaEntrega({ ...base, usuarioId: "u2" }));
    expect(a.startsWith("ENTREGA|")).toBe(true);
  });
});

describe("erroEdicaoVinculo", () => {
  it("permite editar vínculo ativo sem nenhuma assinatura", () => {
    expect(erroEdicaoVinculo({ status: "Ativo", assinadoEm: "", entregaAssinadoEm: "" })).toBeNull();
  });
  it("bloqueia a edição após a assinatura do funcionário ou de quem entregou", () => {
    const msg = "Este termo já foi assinado e não pode mais ser editado.";
    expect(erroEdicaoVinculo({ status: "Ativo", assinadoEm: "2026-12-27T20:00:00Z" })).toBe(msg);
    expect(erroEdicaoVinculo({ status: "Ativo", entregaAssinadoEm: "2026-12-27T20:00:00Z" })).toBe(msg);
  });
  it("bloqueia a edição de vínculo devolvido", () => {
    expect(erroEdicaoVinculo({ status: "Devolvido" })).toBe("As ferramentas deste vínculo já foram devolvidas.");
  });
});
