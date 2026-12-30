import { describe, expect, it } from "vitest";
import { RELATORIOS_BOOK_MEDICAO, medidoDoItem, montarRelatorioBookMedicao, type MedBook } from "@/lib/bookMedicoes";

const meds: MedBook[] = [
  {
    numero: 1, cliente_nome: "UFF", contrato: "", descricao: "Rapel", status: "Em Andamento",
    valor_total_contratado: 75000, valor_total_medido: 25005, fornecedor_nome: "Alfa", data_pagamento: "2026-12-31",
    itens: [{ id: "a", descricao: "Pintura", unidade: "vb", quantidade_contratada: 1, valor_unitario: 75000, valor_total_contratado: 75000 }],
    medicoes: [{ numero: 1, data: "2026-12-10", tipo: "percentual", valor_total: 25005, percentual_total: 33.34, status: "Liberada", observacao: "", itens: [{ item_id: "a", percentual: 33.34, valor: 25005 }] }],
  },
  {
    numero: 2, cliente_nome: "Guarda", contrato: "01-2026", descricao: "Cobertura", status: "Concluída",
    valor_total_contratado: 36180, valor_total_medido: 36180, fornecedor_nome: null,
    itens: [{ id: "b", descricao: "Telhado", unidade: "m2", quantidade_contratada: 10, valor_unitario: 3618, valor_total_contratado: 36180 }],
    medicoes: [{ numero: 1, data: "2026-11-05", tipo: "valor", valor_total: 36180, percentual_total: 100, status: "Liberada", observacao: "", itens: [{ item_id: "b", valor: 36180 }] }],
  },
];

describe("book de medições", () => {
  it("oferece ao menos 12 relatórios e todos montam com o mesmo número de colunas em cada linha", () => {
    expect(RELATORIOS_BOOK_MEDICAO.length).toBeGreaterThanOrEqual(12);
    for (const r of RELATORIOS_BOOK_MEDICAO) {
      const t = montarRelatorioBookMedicao(r.value, meds);
      for (const l of t.body) expect(l.length, r.value).toBe(t.head.length);
      expect(montarRelatorioBookMedicao(r.value, []).body, r.value).toEqual([]);
    }
  });

  it("analítico fecha contratado, medido e saldo no total", () => {
    const t = montarRelatorioBookMedicao("med_analitico", meds);
    expect(t.body.at(-1)).toEqual(["TOTAL", "", "", "", "", "2 medição(ões)", 111180, 61185, 49995, "55,03%", ""]);
  });

  it("saldo a medir deixa de fora a medição concluída", () => {
    const t = montarRelatorioBookMedicao("med_saldo", meds);
    expect(t.body.map((l) => l[0])).toEqual([1, "TOTAL"]);
  });

  it("soma o medido do item e agrupa lançamentos por mês e por fornecedor", () => {
    expect(medidoDoItem(meds[0]!, meds[0]!.itens[0]!)).toBe(25005);
    expect(montarRelatorioBookMedicao("lanc_mes", meds).body).toEqual([["Nov/2026", 1, 36180, "59,13%"], ["Dez/2026", 1, 25005, "40,87%"], ["TOTAL", 2, 61185, "100,00%"]]);
    expect(montarRelatorioBookMedicao("med_fornecedor", meds).body.map((l) => l[0])).toEqual(["Alfa", "Sem fornecedor", "TOTAL"]);
    expect(montarRelatorioBookMedicao("pag_previsao", meds).body[0]?.[0]).toBe("31/12/2026");
  });
});
