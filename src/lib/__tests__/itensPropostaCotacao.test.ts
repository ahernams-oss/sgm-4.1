import { describe, expect, it } from "vitest";
import { normalizarItensProposta, propostaTemItemIndisponivel, subtotalItensProposta, validarItensProposta } from "../itensPropostaCotacao";

const disponivel = { quantidade: 2, precoUnitario: 12.5 };
const indisponivel = { quantidade: 4, precoUnitario: 0, naoTem: true };

describe("itens indisponíveis na proposta da cotação", () => {
  it("permite salvar item sem preço somente quando marcado como não tem", () => {
    expect(validarItensProposta([disponivel, indisponivel])).toBeNull();
    expect(validarItensProposta([disponivel, { quantidade: 4, precoUnitario: 0 }]))
      .toBe("Preencha o preço dos itens disponíveis, ou marque “Não tem” ou zere a quantidade.");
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

  it("trata quantidade zerada como item que o fornecedor não tem, sem exigir preço", () => {
    const itens = [
      { quantidade: 0, precoUnitario: 0 },
      { quantidade: 3, precoUnitario: 910 },
      { quantidade: 3, precoUnitario: 849 },
    ];
    expect(validarItensProposta(itens)).toBeNull();
    expect(subtotalItensProposta(itens)).toBe(5277);
    expect(propostaTemItemIndisponivel(itens)).toBe(true);
    expect(normalizarItensProposta(itens)[0]).toEqual({ quantidade: 0, precoUnitario: 0, naoTem: true });
  });

  it("continua exigindo preço de item com quantidade e recusa proposta toda zerada", () => {
    expect(validarItensProposta([{ quantidade: 3, precoUnitario: 0 }])).not.toBeNull();
    expect(validarItensProposta([{ quantidade: 0, precoUnitario: 0 }])).not.toBeNull();
  });
});

import { vencedoresDaAprovacao } from "../itensPropostaCotacao";

describe("aprovação com item que ninguém ofertou", () => {
  const itens = [{ id: "filtro" }, { id: "vareta" }, { id: "fita" }];
  const linha = (itemId: string, precoUnitario: number, naoTem = false) => ({ itemId, quantidade: naoTem ? 0 : 5, precoUnitario, naoTem });
  const propostas = [
    { fornecedorId: "jcm", itens: [linha("filtro", 0, true), linha("vareta", 182.98), linha("fita", 3.07)] },
    { fornecedorId: "lle", itens: [linha("filtro", 0, true), linha("vareta", 0, true), linha("fita", 10)] },
  ];

  it("aprova os itens ofertados e deixa de fora o que ninguém tem", () => {
    const r = vencedoresDaAprovacao(itens, propostas, { vareta: "jcm", fita: "jcm" });
    expect(r.pendente).toBeNull();
    expect(r.vencedores).toEqual({ vareta: "jcm", fita: "jcm" });
    expect(r.semOferta.map(i => i.id)).toEqual(["filtro"]);
  });

  it("continua exigindo fornecedor válido para item que alguém ofertou", () => {
    expect(vencedoresDaAprovacao(itens, propostas, { fita: "jcm" }).pendente?.id).toBe("vareta");
    expect(vencedoresDaAprovacao(itens, propostas, { vareta: "lle", fita: "lle" }).pendente?.id).toBe("vareta");
  });
});
