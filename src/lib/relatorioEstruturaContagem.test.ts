import { describe, expect, it } from "vitest";
import type { LocalCliente } from "@/contexts/ClientesContext";
import { criarExcelEstruturaContagem } from "./relatorioEstruturaContagem";

describe("totais do Excel de estrutura", () => {
  it("mantém subtotais e total geral como fórmulas recalculáveis", () => {
    const local = { descricao: "Local", pavimentos: [{ descricao: "P", setores: [{ descricao: "S1" }, { descricao: "S2" }] }] } as LocalCliente;
    const wb = criarExcelEstruturaContagem([{ nome: "Cliente", locais: [local] }]);
    const resumo = wb.getWorksheet("Setores por Local");
    expect(resumo?.getCell("C2").value).toEqual({ formula: "SUM('Estrutura'!E2:E3)", result: 2 });
    expect(resumo?.getCell("C3").value).toEqual({ formula: "SUM(C2:C2)", result: 2 });
  });
});