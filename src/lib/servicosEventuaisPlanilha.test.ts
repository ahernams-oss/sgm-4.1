import { describe, expect, it } from "vitest";
import { colunasEventuais, conferirEventuais } from "./servicosEventuaisPlanilha";
const cliente = "fe477264-d4a1-4358-9193-0c013bd979b8";
const linha = ["Grupo", "Sub", "001", "Inspeção", "un", "20", "1.550,00", "10", "Contrato"];
const conferir = (rows: unknown[][], existentes: string[] = []) => conferirEventuais([Array.from(colunasEventuais), ...rows], cliente, "260", existentes);
describe("planilha de serviços eventuais", () => {
  it("preserva item textual e vincula ao cliente/contrato selecionado com valores brasileiros", () => {
    expect(conferir([linha])[0]?.entrada).toMatchObject({ item: "001", cliente_id: cliente, contrato_id: "260", quantidade: 20, preco_unitario: 1550, citl_percentual: 10 });
  });
  it("ignora itens existentes e repetidos sem sobrescrever", () => {
    expect(conferir([linha, linha]).map(c => c.situacao)).toEqual(["Novo", "Ignorado"]);
    expect(conferir([linha], ["001"])[0]).toMatchObject({ situacao: "Ignorado" });
  });
  it("aceita células numéricas e valores zero", () => {
    expect(conferir([["", "", "002", "Transporte", "h", 0, 1200.5, 0, ""]])[0]?.entrada).toMatchObject({ quantidade: 0, preco_unitario: 1200.5, citl_percentual: 0 });
  });
  it("rejeita dados ausentes, negativos e CITL acima de 100", () => {
    for (const [indice, valor] of [[5, ""], [6, "-1"], [7, "101"], [3, ""]] as const) {
      const invalida: unknown[] = [...linha]; invalida[indice] = valor;
      expect(conferir([invalida])[0]?.situacao).toBe("Erro");
    }
  });
  it("ignora linhas vazias, exige cabeçalho e limita a 500 itens", () => {
    expect(conferir([[], linha])).toHaveLength(1);
    expect(() => conferirEventuais([["Item"], linha], cliente, "260", [])).toThrow("cabeçalhos");
    expect(() => conferir(Array.from({ length: 501 }, () => linha))).toThrow("500");
  });
});