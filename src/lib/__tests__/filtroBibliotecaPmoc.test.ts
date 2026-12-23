import { describe, expect, it } from "vitest";
import { FILTROS_BIBLIOTECA_VAZIOS, filtrarRotinasBiblioteca, opcoesDaBiblioteca } from "../filtroBibliotecaPmoc";

const rotinas = [
  { titulo: "10A - SISTEMA DE DRENAGEM - MENSAL", descricao: "Limpar bandeja", tipoEquipamento: "SPLIT HI-WALL", tipoAtividade: "Preventiva", periodicidadeSugerida: "Mensal" },
  { titulo: "10B - SISTEMA DE DRENAGEM - TRIMESTRAL", descricao: "", tipoEquipamento: "SPLIT HI-WALL", tipoAtividade: "Preventiva", periodicidadeSugerida: "Trimestral" },
  { titulo: "20A - Inspeção elétrica", descricao: "Reaperto de bornes", tipoEquipamento: "Chiller", tipoAtividade: "Corretiva", periodicidadeSugerida: "Mensal" },
  { titulo: "Sem tipo", descricao: null, tipoEquipamento: "", tipoAtividade: "Preventiva", periodicidadeSugerida: "Anual" },
];
const f = (p: Partial<typeof FILTROS_BIBLIOTECA_VAZIOS>) => filtrarRotinasBiblioteca(rotinas, { ...FILTROS_BIBLIOTECA_VAZIOS, ...p }).map(r => r.titulo);

describe("filtrarRotinasBiblioteca", () => {
  it("sem filtros devolve todas as rotinas", () => {
    expect(f({})).toHaveLength(4);
  });
  it("busca ignora acentos e maiúsculas e exige todos os termos", () => {
    expect(f({ busca: "inspecao ELETRICA" })).toEqual(["20A - Inspeção elétrica"]);
    expect(f({ busca: "drenagem trimestral" })).toEqual(["10B - SISTEMA DE DRENAGEM - TRIMESTRAL"]);
    expect(f({ busca: "drenagem chiller" })).toEqual([]);
  });
  it("busca também encontra pela descrição", () => {
    expect(f({ busca: "bornes" })).toEqual(["20A - Inspeção elétrica"]);
  });
  it("combina os filtros com a busca", () => {
    expect(f({ tipoEquipamento: "SPLIT HI-WALL", periodicidade: "Mensal" })).toEqual(["10A - SISTEMA DE DRENAGEM - MENSAL"]);
    expect(f({ tipoAtividade: "Corretiva", busca: "drenagem" })).toEqual([]);
  });
});

describe("opcoesDaBiblioteca", () => {
  it("lista valores distintos em ordem, sem vazios", () => {
    expect(opcoesDaBiblioteca(rotinas, "tipoEquipamento")).toEqual(["Chiller", "SPLIT HI-WALL"]);
    expect(opcoesDaBiblioteca(rotinas, "periodicidadeSugerida")).toEqual(["Anual", "Mensal", "Trimestral"]);
  });
});

import { FILTROS_ATIVIDADES_VAZIOS, filtrarAtividadesPlano } from "../filtroBibliotecaPmoc";

describe("filtrarAtividadesPlano", () => {
  const ativs = [
    { descricao: "ACJ - 2A - SISTEMA DE FILTRAGEM - MENSAL", equipamentoNome: "", tipo: "Preventiva", periodicidade: "Mensal" },
    { descricao: "ACJ - 3A - SERPENTINAS - TRIMESTRAL", equipamentoNome: "Split sala 2", tipo: "Preventiva", periodicidade: "Trimestral" },
    { descricao: "Troca de compressor", equipamentoNome: null, tipo: "Corretiva", periodicidade: "Anual" },
  ];
  const g = (p: Partial<typeof FILTROS_ATIVIDADES_VAZIOS>) => filtrarAtividadesPlano(ativs, { ...FILTROS_ATIVIDADES_VAZIOS, ...p }).map(a => a.descricao);
  it("sem filtros devolve todas", () => { expect(g({})).toHaveLength(3); });
  it("busca livre ignora acentos e acha por descrição ou equipamento", () => {
    expect(g({ busca: "filtragem acj" })).toEqual(["ACJ - 2A - SISTEMA DE FILTRAGEM - MENSAL"]);
    expect(g({ busca: "SALA 2" })).toEqual(["ACJ - 3A - SERPENTINAS - TRIMESTRAL"]);
  });
  it("combina busca, tipo e periodicidade", () => {
    expect(g({ periodicidade: "Mensal" })).toEqual(["ACJ - 2A - SISTEMA DE FILTRAGEM - MENSAL"]);
    expect(g({ tipo: "Corretiva" })).toEqual(["Troca de compressor"]);
    expect(g({ busca: "acj", tipo: "Preventiva", periodicidade: "Anual" })).toEqual([]);
  });
});

describe("ordem das rotinas da biblioteca", () => {
  it("segue a numeração 1, 2, 3… e não 1, 10, 11", () => {
    const lista = ["10A - X", "11B - X", "1B - X", "2A - X", "1A - X", "12A - X", "3A - X"].map(titulo => ({ titulo }));
    expect(filtrarRotinasBiblioteca(lista, FILTROS_BIBLIOTECA_VAZIOS).map(r => r.titulo))
      .toEqual(["1A - X", "1B - X", "2A - X", "3A - X", "10A - X", "11B - X", "12A - X"]);
  });
});
