import { describe, expect, it } from "vitest";
import { localizacaoFaltante } from "@/lib/localizacaoSolicitacao";

describe("localização obrigatória na abertura da SS", () => {
  it("exige o Local", () => {
    expect(localizacaoFaltante({ local_id: "", pavimento_id: "p", setor_id: "s" })).toBe("Local");
  });
  it("exige o Pavimento", () => {
    expect(localizacaoFaltante({ local_id: "l", pavimento_id: null, setor_id: "s" })).toBe("Pavimento");
  });
  it("exige o Setor, mesmo com Local e Pavimento informados", () => {
    expect(localizacaoFaltante({ local_id: "l", pavimento_id: "p", setor_id: "  " })).toBe("Setor");
    expect(localizacaoFaltante({ local_id: "l", pavimento_id: "p" })).toBe("Setor");
  });
  it("aceita quando os três estão informados", () => {
    expect(localizacaoFaltante({ local_id: "l", pavimento_id: "p", setor_id: "s" })).toBeNull();
  });
});
