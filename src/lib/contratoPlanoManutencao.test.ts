import { describe, expect, it } from "vitest";
import { contratoAoEscolherCliente, numerosContratoCliente } from "./contratoPlanoManutencao";

describe("contrato do plano de manutenção", () => {
  it("traz o número do único contrato do cliente", () => {
    const numeros = numerosContratoCliente({ contratos: [{ numero: " 42/2026 " }] });
    expect(numeros).toEqual(["42/2026"]);
    expect(contratoAoEscolherCliente(numeros)).toBe("42/2026");
  });
  it("com vários contratos lista todos e deixa a escolha em branco", () => {
    const numeros = numerosContratoCliente({ contratos: [{ numero: "10/2026" }, { numero: "" }, { numero: "42/2026" }, { numero: "10/2026" }] });
    expect(numeros).toEqual(["10/2026", "42/2026"]);
    expect(contratoAoEscolherCliente(numeros)).toBe("");
  });
  it("cliente sem contrato não preenche nada", () => {
    expect(contratoAoEscolherCliente(numerosContratoCliente({ contratos: null }))).toBe("");
    expect(numerosContratoCliente(undefined)).toEqual([]);
  });
});
