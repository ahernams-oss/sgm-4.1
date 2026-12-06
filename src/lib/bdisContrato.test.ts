import { describe, expect, it } from "vitest";
import { CAMPOS_BDI_CONTRATO, primeiroBdiInformado, validarBdi, validarBdisContrato } from "./bdisContrato";

describe("BDIs do contrato", () => {
  for (const { chave } of CAMPOS_BDI_CONTRATO) {
    it(`${chave} aceita BDI negativo como desconto e mantém validação numérica`, () => {
      for (const valor of ["", "0", "100", "25,5", "-10", "-0,01"]) {
        expect(validarBdisContrato({ [chave]: valor })).toEqual({});
      }
      for (const valor of ["100,01", "abc", "Infinity"]) {
        expect(validarBdisContrato({ [chave]: valor })[chave]).toBeDefined();
      }
    });
  }
  it("valida os quatro valores independentemente e aceita contratos antigos", () => {
    expect(validarBdisContrato({})).toEqual({});
    const erros = validarBdisContrato({ bdiGeral: "10", bdiMaterial: "101", bdiServicos: "20,5", bdiEspecial: "-1" });
    expect(Object.keys(erros)).toEqual(["bdiMaterial"]);
  });
  it("BDI legado aceita desconto de licitação", () => {
    expect(validarBdi("-10")).toBeUndefined();
    expect(validarBdi("abc")).toBeDefined();
  });
  it("relatório recupera BDI negativo em vez de ignorá-lo e aplica desconto percentual", () => {
    const bdi = primeiroBdiInformado(["", "-10", "25"]);
    expect(bdi).toBe(-10);
    expect(1000 * (1 + (bdi ?? 0) / 100)).toBe(900);
    expect(primeiroBdiInformado(["-10,5"])).toBe(-10.5);
    expect(primeiroBdiInformado(["", null, "abc"])).toBeUndefined();
  });
});