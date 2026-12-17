import { describe, expect, it } from "vitest";
import { correspondeCentroCustoCompras, opcoesCentroCustoCompras } from "../centroCustoCompras";

const requisicoes = [
  { id: "req-z", centroCusto: "cliente-z", centroCustoNome: "Zona Norte" },
  { id: "req-a", centroCusto: "cliente-a", centroCustoNome: "Acari" },
  { id: "req-a-2", centroCusto: "cliente-a", centroCustoNome: "Acari" },
];

const pedidos = [
  { id: "pc-z", requisicaoId: "req-z" },
  { id: "pc-a", requisicaoId: "req-a" },
  { id: "pc-a-2", requisicaoId: "req-a-2" },
];

describe("filtro de centro de custo das compras", () => {
  it("mantém todos os pedidos quando nenhum centro específico está selecionado", () => {
    expect(pedidos.every(pedido => correspondeCentroCustoCompras(pedido, requisicoes, "Todos"))).toBe(true);
  });

  it("seleciona somente pedidos vinculados ao centro de custo escolhido", () => {
    expect(pedidos.filter(pedido => correspondeCentroCustoCompras(pedido, requisicoes, "cliente-a")).map(pedido => pedido.id))
      .toEqual(["pc-a", "pc-a-2"]);
    expect(correspondeCentroCustoCompras(pedidos[0]!, requisicoes, "cliente-a")).toBe(false);
  });

  it("não associa um pedido sem requisição localizada", () => {
    expect(correspondeCentroCustoCompras({ requisicaoId: "ausente" }, requisicoes, "cliente-a")).toBe(false);
  });

  it("lista centros sem repetição e em ordem alfabética", () => {
    expect(opcoesCentroCustoCompras(pedidos, requisicoes)).toEqual([
      { id: "cliente-a", nome: "Acari" },
      { id: "cliente-z", nome: "Zona Norte" },
    ]);
  });
});
