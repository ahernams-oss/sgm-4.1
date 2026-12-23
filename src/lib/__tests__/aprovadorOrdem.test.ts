import { describe, expect, it } from "vitest";
import { aprovacaoDaOrdem, papelAssinaturaOrdem, textoAprovacaoOrdem } from "../aprovadorOrdem";

describe("aprovador da ordem de compra", () => {
  const aprovacao = aprovacaoDaOrdem({ aprovadoPor: "Jorge Santos Jr.", aprovadoEm: "2026-12-21T23:19:41.559Z" });

  it("usa quem aprovou a cotação, com data e hora de Brasília", () => {
    expect(aprovacao).toEqual({ nome: "Jorge Santos Jr.", em: "2026-12-21T23:19:41.559Z" });
    expect(textoAprovacaoOrdem(aprovacao!)).toBe("Jorge Santos Jr. em 21/12/2026 20:19");
  });

  it("não inventa aprovador quando a cotação não tem registro", () => {
    expect(aprovacaoDaOrdem({ aprovadoPor: "  ", aprovadoEm: null })).toBeNull();
    expect(aprovacaoDaOrdem(undefined)).toBeNull();
  });

  it("quem só emitiu a ordem assina como Emitente, não como Aprovador", () => {
    expect(papelAssinaturaOrdem("Junior dos Anjos de Araujo", aprovacao)).toBe("Emitente");
  });

  it("quem aprovou a cotação e assinou a ordem continua Aprovador", () => {
    expect(papelAssinaturaOrdem("jorge  santos jr.", aprovacao)).toBe("Aprovador");
  });

  it("mantém o rótulo antigo quando não há aprovador registrado", () => {
    expect(papelAssinaturaOrdem("Junior dos Anjos de Araujo", null)).toBe("Aprovador");
  });
});
