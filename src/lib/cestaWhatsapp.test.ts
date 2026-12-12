import { describe, it, expect } from "vitest";

import { intervaloCampanhaCestaSegundos as intervalo } from "./cestaWhatsapp";
describe("intervalo da campanha", () => {
  it("primeira mensagem sai sem espera", () => expect(intervalo(0)).toBe(0));
  it("dentro do grupo de 3 espera entre 12 e 36 s", () => {
    expect(intervalo(1, () => 0)).toBe(12);
    expect(intervalo(2, () => 1)).toBe(36);
    expect(intervalo(47, () => 0.5)).toBeGreaterThanOrEqual(12);
  });
  it("novo grupo de 3 espera 10 s", () => { expect(intervalo(3)).toBe(10); expect(intervalo(45)).toBe(10); });
  it("a cada 48 mensagens pausa 8 minutos", () => { expect(intervalo(48)).toBe(480); expect(intervalo(96)).toBe(480); });
});
