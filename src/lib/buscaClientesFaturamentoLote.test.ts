import { describe, expect, it } from "vitest";
import { opcoesClientesFaturamentoLote } from "./buscaClientesFaturamentoLote";
import { filtrarOpcoesBusca } from "../components/BuscaSelect";

const clientes = [
  { id: "elite", tipo: "Cliente", codigo: 8, nome: "DIVISÃO DE ELITE DA GUARDA MUNICIPAL", nomeFantasia: "Força Municipal", cnpj: "12.345.678/0001-90" },
  { id: "mgi", tipo: "Cliente", codigo: 56, nome: "Ministério da Gestão e da Inovação", nomeFantasia: "MGI" },
  { id: "fornecedor", tipo: "Fornecedor", nome: "Fornecedor de materiais" },
  { id: "legado", nome: "Cliente legado" },
];

describe("Busca de clientes no faturamento em lote", () => {
  it("preserva todos, IDs e clientes legados sem incluir fornecedores", () => {
    expect(opcoesClientesFaturamentoLote(clientes).map(c => c.id)).toEqual(["all", "legado", "elite", "mgi"]);
  });
  it.each([
    ["elite divisao", "elite"],
    ["FORCA MUNICIPAL", "elite"],
    ["12345678000190", "elite"],
    ["12.345.678/0001-90", "elite"],
    ["56 ministerio", "mgi"],
    ["mgi", "mgi"],
  ])("encontra %s preservando o ID selecionado", (busca, id) => {
    expect(filtrarOpcoesBusca(opcoesClientesFaturamentoLote(clientes), busca).map(c => c.id)).toEqual([id]);
  });
  it("retorna lista vazia quando não há correspondência", () => {
    expect(filtrarOpcoesBusca(opcoesClientesFaturamentoLote(clientes), "inexistente")).toEqual([]);
  });
  it("busca numérica também encontra trechos do CNPJ", () => {
    expect(filtrarOpcoesBusca(opcoesClientesFaturamentoLote(clientes), "56").map(c => c.id)).toEqual(["elite", "mgi"]);
  });
  it("não modifica o cadastro ou a ordem original dos clientes", () => {
    const antes = structuredClone(clientes);
    opcoesClientesFaturamentoLote(clientes);
    expect(clientes).toEqual(antes);
  });
});