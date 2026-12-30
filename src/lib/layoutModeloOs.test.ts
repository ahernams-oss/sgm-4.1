import { describe, expect, it } from "vitest";
import { usaLayoutFiocruz } from "./layoutModeloOs";

describe("usaLayoutFiocruz", () => {
  it("a cópia Modelo_JardimBotanico imprime no mesmo layout do Modelo_FioCruz", () => {
    expect(usaLayoutFiocruz("Modelo_FioCruz")).toBe(true);
    expect(usaLayoutFiocruz("Modelo_JardimBotanico")).toBe(true);
  });
  it("os demais modelos e cliente sem modelo ficam no layout padrão", () => {
    expect(usaLayoutFiocruz("Modelo_Saude")).toBe(false);
    expect(usaLayoutFiocruz("Modelo_Educação")).toBe(false);
    expect(usaLayoutFiocruz("")).toBe(false);
    expect(usaLayoutFiocruz(undefined)).toBe(false);
  });
});
