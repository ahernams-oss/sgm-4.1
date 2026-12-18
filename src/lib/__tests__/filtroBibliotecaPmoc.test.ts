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
