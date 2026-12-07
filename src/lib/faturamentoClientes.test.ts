import { describe, expect, it } from "vitest";
import type { OrdemServico } from "@/contexts/OrdensServicoContext";
import { calcularValorTotalOS, somarOrdensSelecionadas } from "./faturamentoClientes";

const ordens = [
  { id: "os-1", materiais: [{ valorTotal: 100 }], materiaisEstoque: [{ valorTotal: 50 }], bdi: 10 },
  { id: "os-2", materiais: [{ valorTotal: 200 }], materiaisEstoque: [], bdi: 0 },
  { id: "os-3", materiais: [{ valorTotal: 500 }], materiaisEstoque: [], bdi: 0 },
] as OrdemServico[];

describe("somatório de O.S. selecionadas", () => {
  it("soma somente as marcadas incluindo materiais, estoque e BDI", () => {
    expect(somarOrdensSelecionadas(ordens, new Set(["os-1", "os-2"]))).toBe(365);
  });
  it("atualiza ao desmarcar uma O.S. e ao limpar a seleção", () => {
    const selecionadas = new Set(["os-1", "os-2"]);
    selecionadas.delete("os-1");
    expect(somarOrdensSelecionadas(ordens, selecionadas)).toBe(200);
    selecionadas.clear();
    expect(somarOrdensSelecionadas(ordens, selecionadas)).toBe(0);
  });
  it("inclui seleções de outras páginas sem somar registros inexistentes", () => {
    expect(somarOrdensSelecionadas(ordens, new Set(["os-1", "os-3", "ausente"]))).toBe(665);
  });
});

describe("valores do fechamento e da grade de O.S.", () => {
  it("inclui o BDI de 18% na base de R$ 189.019,38 do fechamento informado", () => {
    const os = { materiais: [{ valorTotal: 189019.38 }], materiaisEstoque: [], bdi: 18 } as unknown as OrdemServico;
    expect(calcularValorTotalOS(os)).toBeCloseTo(223042.87, 2);
  });
  it("usa o BDI salvo de cada ordem, não o contrato atual", () => {
    const os = { materiais: [{ valorTotal: 100 }], materiaisEstoque: [{ valorTotal: 50 }], bdi: 18 } as unknown as OrdemServico;
    expect(calcularValorTotalOS(os)).toBe(177);
    expect(calcularValorTotalOS({ ...os, bdi: 0 })).toBe(150);
  });
  it("preserva desconto e normaliza percentual com vírgula", () => {
    const os = { materiais: [{ valorTotal: 100 }], materiaisEstoque: [], bdi: "-10,5" } as unknown as OrdemServico;
    expect(calcularValorTotalOS(os)).toBe(89.5);
  });
});
