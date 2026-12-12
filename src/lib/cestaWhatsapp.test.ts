import { describe, it, expect } from "vitest";

import {
  intervaloCampanhaCestaSegundos as intervalo,
  CARTOES_ATE_PAUSA_CESTA,
  ENVIOS_POR_CARTAO_CESTA,
} from "./cestaWhatsapp";

/** Wait before the orientation message of the card at 0-based position `cartao`. */
const antesDoCartao = (cartao: number) => intervalo(cartao * ENVIOS_POR_CARTAO_CESTA);

describe("intervalo da campanha", () => {
  it("primeira mensagem sai sem espera", () => expect(intervalo(0)).toBe(0));
  it("dentro do grupo de 3 espera entre 12 e 36 s", () => {
    expect(intervalo(1, () => 0)).toBe(12);
    expect(intervalo(2, () => 1)).toBe(36);
    expect(intervalo(47, () => 0.5)).toBeGreaterThanOrEqual(12);
  });
  it("novo grupo de 3 espera 10 s", () => { expect(intervalo(3)).toBe(10); expect(intervalo(45)).toBe(10); });
  it("a cada 24 cartões pausa 8 minutos", () => {
    expect(CARTOES_ATE_PAUSA_CESTA).toBe(24);
    // o 25º cartão é o 1º depois de 24 enviados: ele carrega a pausa
    expect(antesDoCartao(24)).toBe(480);
    expect(antesDoCartao(48)).toBe(480);
    // os cartões dentro do bloco de 24 nunca carregam a pausa
    expect(antesDoCartao(23)).not.toBe(480);
    expect(antesDoCartao(25)).not.toBe(480);
  });
});
