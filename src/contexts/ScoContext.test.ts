import { describe, expect, it } from "vitest";
import { normalizarTipoSco, tiposSco } from "./ScoContext";

describe("tipo do item do catálogo na importação", () => {
  it("traz Mao-de-obra como tipo da listagem", () => {
    expect(tiposSco).toEqual(["SCO", "SINAPI", "EMOP", "Mao-de-obra"]);
  });

  it.each(["Mao-de-obra", "mao-de-obra", "MAO DE OBRA", "Mão de Obra", "mao_de_obra"])(
    "reconhece %s como Mao-de-obra",
    (valor) => {
      expect(normalizarTipoSco(valor)).toBe("Mao-de-obra");
    },
  );

  it("mantém os tipos já existentes", () => {
    expect(normalizarTipoSco("SINAPI")).toBe("SINAPI");
    expect(normalizarTipoSco("emop")).toBe("EMOP");
    expect(normalizarTipoSco("SCO")).toBe("SCO");
  });

  it("usa SCO quando o tipo vem em branco ou desconhecido", () => {
    expect(normalizarTipoSco("")).toBe("SCO");
    expect(normalizarTipoSco(undefined)).toBe("SCO");
    expect(normalizarTipoSco("FGV")).toBe("SCO");
  });
});
