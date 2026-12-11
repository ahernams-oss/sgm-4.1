import { describe, expect, it } from "vitest";
import { agruparItensPorTabela } from "./blocosTabelaOrcamento";

const catalogo = ["SINAPI", "SCO", "EMOP", "Mao-de-obra"].map((tipo, i) => ({ codSco: String(i), descricaoSco: tipo, tipo }));
const item = (codSco: string, descricao: string, valorTotal: number) => ({ codSco, descricao, valorTotal });

describe("blocos de orçamento por tabela", () => {
  it("separa as quatro tabelas e calcula um subtotal para cada bloco", () => {
    const itens = [item("2", "EMOP", 16068), item("0", "SINAPI", 13450.5), item("1", "SCO", 10), item("0", "SINAPI", 35860), item("3", "Mao-de-obra", 100)];
    const grupos = agruparItensPorTabela(itens, catalogo);
    expect(grupos.map(g => [g.tabela, g.subtotal])).toEqual([["SINAPI", 49310.5], ["SCO", 10], ["EMOP", 16068], ["Mao-de-obra", 100]]);
    expect(grupos.flatMap(g => g.itens)).toHaveLength(itens.length);
    expect(grupos[0]?.itens).toEqual([itens[1], itens[3]]);
  });
  it("não exibe blocos vazios e soma valores em centavos", () => {
    expect(agruparItensPorTabela([item("0", "SINAPI", 0.1), item("0", "SINAPI", 0.2)], catalogo).map(g => [g.tabela, g.subtotal])).toEqual([["SINAPI", 0.3]]);
    expect(agruparItensPorTabela([], catalogo)).toEqual([]);
  });
  it("usa a descrição para distinguir códigos compartilhados por tabelas", () => {
    const duplicados = [{ codSco: "1", descricaoSco: "Vidro", tipo: "SCO" }, { codSco: "1", descricaoSco: "Andaime", tipo: "EMOP" }];
    expect(agruparItensPorTabela([item("1", "Andaime", 20)], duplicados)[0]?.tabela).toBe("EMOP");
  });
  it("preserva itens ausentes ou ambíguos sem inventar uma tabela", () => {
    const duplicados = [...catalogo, { codSco: "1", descricaoSco: "SCO", tipo: "EMOP" }];
    const itens = [item("1", "SCO", 20), item("999", "Ausente", 30)];
    expect(agruparItensPorTabela(itens, duplicados)).toEqual([{ tabela: "Sem tabela identificada", itens, subtotal: 50 }]);
  });
});