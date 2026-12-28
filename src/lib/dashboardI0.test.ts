import { describe, expect, it } from "vitest";
import { itensDaTabelaI0, resumirI0, tabelasCatalogoI0, tabelasFiltroI0 } from "./dashboardI0";

describe("dashboard I0", () => {
  it("separa os 209 itens LST de abril/2025 do SCO sem alterar o catálogo", () => {
    const catalogo = Array.from({ length: 209 }, (_, i) => ({ codSco: `LST${i + 1}`, tipo: "SCO" }));
    const items = catalogo.map(item => ({ codSco: item.codSco, mes: 4, ano: 2025 }));
    const original = structuredClone(catalogo);
    expect(resumirI0([...items, { codSco: "SCO001", mes: 4, ano: 2025 }], [
      ...catalogo, { codSco: "SCO001", tipo: "SCO" },
    ])).toEqual([
      { tabela: "LST", mes: 4, ano: 2025, quantidade: 209 },
      { tabela: "SCO", mes: 4, ano: 2025, quantidade: 1 },
    ]);
    expect(catalogo).toEqual(original);
  });

  it("não inventa LST para códigos desconhecidos nem sobrescreve outra tabela", () => {
    expect(resumirI0([
      { codSco: "LST1", mes: 4, ano: 2025 },
      { codSco: "LST2", mes: 4, ano: 2025 },
      { codSco: "LSTABC", mes: 4, ano: 2025 },
    ], [
      { codSco: "LST2", tipo: "EMOP" }, { codSco: "LSTABC", tipo: "SCO" },
    ])).toEqual([
      { tabela: "EMOP", mes: 4, ano: 2025, quantidade: 1 },
      { tabela: "SCO", mes: 4, ano: 2025, quantidade: 1 },
      { tabela: "Tabela não identificada", mes: 4, ano: 2025, quantidade: 1 },
    ]);
  });

  it("conta 13.580 registros SCO em novembro de 2025 e 11.150 SINAPI em maio de 2024", () => {
    const items = [
      ...Array.from({ length: 13580 }, () => ({ codSco: "SCO001", mes: 11, ano: 2025 })),
      ...Array.from({ length: 11150 }, () => ({ codSco: "SIN001", mes: 5, ano: 2024 })),
    ];
    expect(resumirI0(items, [{ codSco: "SCO001", tipo: "SCO" }, { codSco: "SIN001", tipo: "SINAPI" }])).toEqual([
      { tabela: "SCO", mes: 11, ano: 2025, quantidade: 13580 },
      { tabela: "SINAPI", mes: 5, ano: 2024, quantidade: 11150 },
    ]);
  });

  it("separa meses e anos, incluindo registros com valor zero", () => {
    expect(resumirI0([
      { codSco: "A", mes: 11, ano: 2025 }, { codSco: "A", mes: 10, ano: 2025 },
      { codSco: "A", mes: 11, ano: 2024 },
    ], [{ codSco: "A", tipo: "EMOP" }])).toEqual([
      { tabela: "EMOP", mes: 11, ano: 2025, quantidade: 1 },
      { tabela: "EMOP", mes: 10, ano: 2025, quantidade: 1 },
      { tabela: "EMOP", mes: 11, ano: 2024, quantidade: 1 },
    ]);
  });

  it("mantém registros sem correspondência ou com tabelas ambíguas no total", () => {
    expect(resumirI0([{ codSco: "A", mes: 1, ano: 2025 }, { codSco: "B", mes: 1, ano: 2025 }], [
      { codSco: "A", tipo: "SCO" }, { codSco: "A", tipo: "SINAPI" },
    ])).toEqual([{ tabela: "Tabela não identificada", mes: 1, ano: 2025, quantidade: 2 }]);
  });

  it("normaliza códigos e não duplica contagem por repetições no catálogo", () => {
    expect(resumirI0([{ codSco: " a ", mes: 1, ano: 2025 }], [
      { codSco: "A", tipo: "SCO" }, { codSco: "A", tipo: "SCO" },
    ])).toEqual([{ tabela: "SCO", mes: 1, ano: 2025, quantidade: 1 }]);
    expect(resumirI0([], [])).toEqual([]);
  });

  it("oferece Mão de obra no filtro mesmo sem registros e identifica os itens do catálogo de mão de obra", () => {
    expect(tabelasFiltroI0([{ tabela: "SCO", mes: 11, ano: 2026, quantidade: 1 }])).toEqual(["Mão de obra", "SCO"]);
    const resumo = resumirI0([{ codSco: "MO-01", mes: 11, ano: 2026 }], [{ codSco: "MO-01", tipo: "Mao-de-obra" }]);
    expect(resumo).toEqual([{ tabela: "Mão de obra", mes: 11, ano: 2026, quantidade: 1 }]);
    expect(tabelasFiltroI0(resumo)).toEqual(["Mão de obra"]);
  });

  it("lista no cadastro só os códigos da tabela escolhida, um por código", () => {
    const catalogo = [
      { codSco: "SCO001", tipo: "SCO" }, { codSco: "LST7", tipo: "SCO" }, { codSco: "00000412", tipo: "SINAPI" },
      { codSco: "00000412", tipo: "SINAPI" }, { codSco: "MO-01", tipo: "Mao-de-obra" }, { codSco: "X1", tipo: "Nova" },
    ];
    expect(tabelasCatalogoI0(catalogo)).toEqual(["SCO", "SINAPI", "EMOP", "LST", "Mão de obra", "NOVA"]);
    expect(itensDaTabelaI0(catalogo, "SCO").map(i => i.codSco)).toEqual(["SCO001"]);
    expect(itensDaTabelaI0(catalogo, "LST").map(i => i.codSco)).toEqual(["LST7"]);
    expect(itensDaTabelaI0(catalogo, "SINAPI").map(i => i.codSco)).toEqual(["00000412"]);
    expect(itensDaTabelaI0(catalogo, "Mão de obra").map(i => i.codSco)).toEqual(["MO-01"]);
    expect(itensDaTabelaI0(catalogo, "EMOP")).toEqual([]);
  });
});
