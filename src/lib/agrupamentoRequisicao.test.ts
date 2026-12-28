import { describe, expect, it } from "vitest";
import { itensACotar, liberarItensAgrupados, marcarItensAgrupados, motivoBloqueioCotacao, origensDaAgrupada, rotuloAgrupamento, situacaoAgrupamento } from "./agrupamentoRequisicao";

const destino = { id: "d1", numero: 82 };
const itens = [{ id: "a", grupo: "ar" }, { id: "b", grupo: "ar" }, { id: "c", grupo: "eletrica" }];

describe("Agrupamento de requisições de compras", () => {
  it("RC sem itens agrupados não mostra selo e pode ser cotada", () => {
    expect(rotuloAgrupamento(itens)).toBe("");
    expect(motivoBloqueioCotacao(itens)).toBe("");
    expect(itensACotar(itens)).toHaveLength(3);
  });
  it("RC com todos os itens agrupados mostra 'Agrupada na RCS' e não pode mais ser cotada sozinha", () => {
    const todos = marcarItensAgrupados(itens, () => true, destino, "2026-12-28T10:00:00Z");
    expect(rotuloAgrupamento(todos)).toBe("Agrupada na RCS-0082");
    expect(motivoBloqueioCotacao(todos)).toContain("RCS-0082");
    expect(itensACotar(todos)).toHaveLength(0);
  });
  it("RC com parte dos itens agrupados fica 'Parcialmente agrupada' e segue liberada para cotar o restante", () => {
    const parte = marcarItensAgrupados(itens, i => i.grupo === "ar", destino, "2026-12-28T10:00:00Z");
    expect(rotuloAgrupamento(parte)).toBe("Parcialmente agrupada na RCS-0082");
    expect(motivoBloqueioCotacao(parte)).toBe("");
    expect(itensACotar(parte).map(i => i.id)).toEqual(["c"]);
  });
  it("item já agrupado não é levado para outra RC", () => {
    const parte = marcarItensAgrupados(itens, i => i.id === "a", destino, "x");
    const depois = marcarItensAgrupados(parte, () => true, { id: "d2", numero: 94 }, "y");
    expect(depois.find(i => i.id === "a")?.agrupadoNumero).toBe(82);
    expect(situacaoAgrupamento(depois).destinos.map(d => d.numero)).toEqual([82, 94]);
  });
  it("cancelar a RC agrupada devolve os itens à RC de origem", () => {
    const todos = marcarItensAgrupados(itens, () => true, destino, "x");
    const origem = { id: "o1", itens: todos };
    expect(origensDaAgrupada([origem, { id: "d1", itens: [] }, { id: "o2", itens }], "d1")).toEqual([origem]);
    const liberados = liberarItensAgrupados(todos, "d1");
    expect(rotuloAgrupamento(liberados)).toBe("");
    expect(liberados[0]).toEqual({ id: "a", grupo: "ar" });
  });
});

import { correspondeAoFiltroStatus as _filtroStatus } from "./agrupamentoRequisicao";

describe("filtro de status com RCs agrupadas", () => {
  const total = { status: "Enviada", itens: [{ id: "a", agrupadoEm: "x", agrupadoNumero: 94 }] };
  const parcial = { status: "Enviada", itens: [{ id: "a", agrupadoEm: "x", agrupadoNumero: 94 }, { id: "b" }] };
  const simples = { status: "Enviada", itens: [{ id: "a" }] };

  it("RC totalmente agrupada sai de Enviada e aparece em Agrupada", () => {
    expect(_filtroStatus(total, "Enviada")).toBe(false);
    expect(_filtroStatus(total, "Agrupada")).toBe(true);
    expect(_filtroStatus(total, "Todos")).toBe(true);
  });

  it("RC parcialmente agrupada e RC comum continuam no próprio status", () => {
    expect(_filtroStatus(parcial, "Enviada")).toBe(true);
    expect(_filtroStatus(parcial, "Agrupada")).toBe(false);
    expect(_filtroStatus(simples, "Enviada")).toBe(true);
    expect(_filtroStatus(simples, "Agrupada")).toBe(false);
  });
});
