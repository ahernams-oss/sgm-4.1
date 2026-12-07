import { describe, expect, it } from "vitest";
import { agruparPorCategoria } from "./relatoriosOsAnalitico";
import { calcularValorTotalOS } from "./faturamentoClientes";
import type { OrdemServico } from "@/contexts/OrdensServicoContext";

const ordens = [
  { categoria: "Elétrica", localDescricao: "Local A", bdi: 18, materiais: [{ valorTotal: 100 }] },
  { categoria: "Elétrica", localDescricao: "Local B", bdi: -10, materiais: [{ valorTotal: 200 }] },
  { categoria: "Hidráulica", localDescricao: "Local A", bdi: "18,0", materiaisEstoque: [{ valorTotal: 50 }] },
  { categoria: " ", localDescricao: "Local B", bdi: 0, materiais: [{ valorTotal: 0 }] },
] as unknown as OrdemServico[];

describe("Categorias do fechamento faturado por local", () => {
  it("consolida valores com BDI, desconto e ordens sem categoria", () => {
    expect(agruparPorCategoria(ordens, calcularValorTotalOS)).toEqual([
      { nome: "Elétrica", qtd: 2, valor: 298 },
      { nome: "Hidráulica", qtd: 1, valor: 59 },
      { nome: "SEM CATEGORIA", qtd: 1, valor: 0 },
    ]);
  });
  it("segmenta categorias pelo mesmo local do relatório sem duplicar totais", () => {
    const locais = ["Local A", "Local B"].map(local => agruparPorCategoria(ordens.filter(o => o.localDescricao === local), calcularValorTotalOS));
    expect(locais[0]).toEqual([{ nome: "Elétrica", qtd: 1, valor: 118 }, { nome: "Hidráulica", qtd: 1, valor: 59 }]);
    expect(locais[1]).toEqual([{ nome: "Elétrica", qtd: 1, valor: 180 }, { nome: "SEM CATEGORIA", qtd: 1, valor: 0 }]);
    expect(locais.flat().reduce((s, c) => s + c.valor, 0)).toBe(357);
  });
});