import { describe, expect, it } from "vitest";
import { propostaTemItemIndisponivel, subtotalItensProposta, validarItensProposta } from "../itensPropostaCotacao";

const disponivel = { quantidade: 2, precoUnitario: 12.5 };
const indisponivel = { quantidade: 4, precoUnitario: 0, naoTem: true };

describe("itens indisponíveis na proposta da cotação", () => {
  it("permite salvar item sem preço somente quando marcado como não tem", () => {
    expect(validarItensProposta([disponivel, indisponivel])).toBeNull();
    expect(validarItensProposta([disponivel, { quantidade: 4, precoUnitario: 0 }]))
      .toBe("Preencha o preço dos itens disponíveis ou marque “Não tem”.");
  });

  it("não aceita uma proposta sem nenhum item disponível", () => {
    expect(validarItensProposta([indisponivel])).toBe("Informe o preço de ao menos um item disponível.");
    expect(validarItensProposta([])).toBe("Informe o preço de ao menos um item disponível.");
  });

  it("exclui os itens marcados como não tem do subtotal", () => {
    expect(subtotalItensProposta([disponivel, indisponivel])).toBe(25);
  });

  it("reconhece proposta parcial sem alterar propostas antigas", () => {
    expect(propostaTemItemIndisponivel([disponivel, indisponivel])).toBe(true);
    expect(propostaTemItemIndisponivel([disponivel])).toBe(false);
  });
});
