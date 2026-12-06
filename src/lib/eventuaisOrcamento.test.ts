import { describe, expect, it } from "vitest";
import { alterarQuantidadeEventualOrcamento, criarItemEventualOrcamento, ehEventualOrcamento } from "./eventuaisOrcamento";

const catalogo = { id: "servico-1", item: "1", discriminacao: "Serviço de Inspeção de Máquinas", unidade: "un", quantidade: 20, preco_unitario: 1550, citl_percentual: 10, unitario_com_citl: 1705, grupo: "Inspeção", subgrupo: "" };

describe("seleção de serviços eventuais no orçamento", () => {
  it("preserva identidade, contrato e valor da seleção ao salvar e reabrir o JSON existente", () => {
    const item = criarItemEventualOrcamento(catalogo, "260", 2);
    const reabertos = JSON.parse(JSON.stringify([item]));
    expect(reabertos.filter(ehEventualOrcamento)).toEqual([expect.objectContaining({ eventualId: "servico-1", contratoId: "260", quantidade: 2, valorUnitario: 1705, valorTotal: 3410 })]);
  });
  it("permite editar a quantidade sem aplicar CITL novamente", () => {
    expect(alterarQuantidadeEventualOrcamento(criarItemEventualOrcamento(catalogo, "260", 1), 3).valorTotal).toBe(5115);
  });
  it("impede seleção e edição acima do saldo de 20", () => {
    expect(() => criarItemEventualOrcamento(catalogo, "260", 21)).toThrow("supera o saldo");
    expect(() => alterarQuantidadeEventualOrcamento(criarItemEventualOrcamento(catalogo, "260", 1), 21)).toThrow("supera o saldo");
  });
  it("não classifica itens SCO antigos como serviços eventuais", () => {
    const { eventualId, contratoId, saldoDisponivel, ...sco } = criarItemEventualOrcamento(catalogo, "260", 1);
    expect(ehEventualOrcamento(sco)).toBe(false);
  });
});