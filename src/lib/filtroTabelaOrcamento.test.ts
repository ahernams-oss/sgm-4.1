import { describe, expect, it } from "vitest";
import { filtrarTabelaOrcamento, tabelasOrcamento } from "./filtroTabelaOrcamento";

const itens = ["SCO", "SINAPI", "EMOP", "NOVA"].map((tipo, i) => ({ tipo, codSco: String(i), descricaoSco: "Material" }));

describe("tabelas na pesquisa do orçamento", () => {
  it("inclui SCO, SINAPI, EMOP, Mao-de-obra e outras tabelas cadastradas", () => {
    expect(tabelasOrcamento(itens)).toEqual(["SCO", "SINAPI", "EMOP", "Mao-de-obra", "NOVA"]);
  });
  it("sem seleção inclui todas as tabelas", () => {
    expect(filtrarTabelaOrcamento(itens, "", "")).toEqual(itens);
  });
  it.each(["SCO", "SINAPI", "EMOP", "NOVA"])("selecionar %s restringe os resultados", tabela => {
    expect(filtrarTabelaOrcamento(itens, tabela, "material")).toEqual(itens.filter(item => item.tipo === tabela));
  });
  it("combina pesquisa e tabela antes de limitar os resultados", () => {
    const muitos = Array.from({ length: 60 }, () => itens[0]).filter(item => item !== undefined);
    expect(filtrarTabelaOrcamento([...muitos, ...itens], "SINAPI", "1")).toEqual([itens[1]]);
    expect(filtrarTabelaOrcamento(itens, "SINAPI", "ausente")).toEqual([]);
  });
});