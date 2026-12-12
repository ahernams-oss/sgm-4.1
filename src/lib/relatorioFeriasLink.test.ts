import { describe, expect, it } from "vitest";
import {
  expiraEmDoRelatorio,
  linkAindaValido,
  tokenDoRelatorio,
  urlDoRelatorio,
} from "./relatorioFeriasLink";

describe("link do relatório de férias", () => {
  it("gera token imprevisível e diferente a cada chamada", () => {
    const a = tokenDoRelatorio();
    const b = tokenDoRelatorio();
    expect(a).toMatch(/^[0-9a-f]{48}$/);
    expect(a).not.toBe(b);
  });

  it("monta o endereço no próprio sistema, nunca uma assinatura de arquivo", () => {
    const url = urlDoRelatorio("https://reserva.lasant.com.br/", "abc123");
    expect(url).toBe("https://reserva.lasant.com.br/api/public/relatorio-ferias/abc123");
    expect(url).not.toContain("signed");
    expect(url).not.toContain("token=eyJ");
  });

  it("mantém o prazo de 60 dias", () => {
    const agora = Date.parse("2026-12-12T12:00:00.000Z");
    expect(expiraEmDoRelatorio(agora)).toBe("2027-02-10T12:00:00.000Z");
  });

  it("corta o acesso quando o registro é desativado ou o prazo passa", () => {
    const agora = Date.parse("2026-12-12T12:00:00.000Z");
    const dentroDoPrazo = { ativo: true, expira_em: "2027-01-01T00:00:00.000Z" };
    expect(linkAindaValido(dentroDoPrazo, agora)).toBe(true);
    expect(linkAindaValido({ ...dentroDoPrazo, ativo: false }, agora)).toBe(false);
    expect(linkAindaValido({ ativo: true, expira_em: "2026-12-01T00:00:00.000Z" }, agora)).toBe(false);
    expect(linkAindaValido(null, agora)).toBe(false);
    expect(linkAindaValido({ ativo: true, expira_em: "data inválida" }, agora)).toBe(false);
  });
});
