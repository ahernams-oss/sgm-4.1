import { describe, expect, it } from "vitest";
import { centrosCustoDoTitulo, chaveCentroCusto, correspondeCentroCustoCompras, opcoesCentroCustoCompras } from "../centroCustoCompras";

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

describe("centrosCustoDoTitulo", () => {
  it("mostra primeiro o centro de custo da ordem de compra e não repete nomes", () => {
    expect(centrosCustoDoTitulo(requisicoes[1], ["Sede", " acari ", null, undefined])).toEqual(["Acari", "Sede"]);
  });

  it("usa os centros do próprio título quando não há ordem de compra", () => {
    expect(centrosCustoDoTitulo(undefined, ["Sede", "Obras"])).toEqual(["Sede", "Obras"]);
    expect(centrosCustoDoTitulo(undefined, [null])).toEqual([]);
  });
});

describe("chaveCentroCusto", () => {
  it("identifica o mesmo centro de custo com maiúsculas ou espaços diferentes", () => {
    expect(chaveCentroCusto(" Acari ")).toBe(chaveCentroCusto("ACARI"));
    expect(chaveCentroCusto("Acari")).not.toBe(chaveCentroCusto("Sede"));
  });
});
