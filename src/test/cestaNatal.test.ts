import { describe, expect, it } from "vitest";
import { codigoDoQr, conteudoQrCesta } from "@/lib/cestaNatal";

describe("QR da cesta de Natal", () => {
  const cod = "0123456789abcdef0123456789abcdef";
  it("lê o código de um cartão válido", () => { expect(codigoDoQr(conteudoQrCesta(cod))).toBe(cod); });
  it("rejeita QR que não é cartão de cesta", () => { expect(codigoDoQr("LST123")).toBeNull(); expect(codigoDoQr("SGM-CESTA:abc")).toBeNull(); });
});
