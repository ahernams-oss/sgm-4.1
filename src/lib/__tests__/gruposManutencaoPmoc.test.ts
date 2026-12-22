import { describe, expect, it } from "vitest";
import { erroNomeGrupo, rotinasPorGrupo, SEM_GRUPO } from "../gruposManutencaoPmoc";
import { FILTROS_BIBLIOTECA_VAZIOS, filtrarRotinasBiblioteca } from "../filtroBibliotecaPmoc";

const grupos = [{ id: "g1", nome: "Climatização", descricao: "" }, { id: "g2", nome: "Elétrica", descricao: "" }];
const rotinas = [
  { titulo: "Limpeza de filtro", grupoId: "g1" },
  { titulo: "Reaperto de bornes", grupoId: "g2" },
  { titulo: "Inspeção visual", grupoId: "" },
];

describe("grupos de manutenção da biblioteca PMOC", () => {
  it("exige nome e recusa nome repetido, ignorando acentos e maiúsculas", () => {
    expect(erroNomeGrupo("   ", grupos)).toBe("Informe o nome do grupo.");
    expect(erroNomeGrupo(" climatizacao ", grupos)).toBe("Já existe um grupo com esse nome.");
    expect(erroNomeGrupo("Hidráulica", grupos)).toBeNull();
  });
  it("permite salvar o próprio grupo em edição com o mesmo nome", () => {
    expect(erroNomeGrupo("Climatização", grupos, "g1")).toBeNull();
    expect(erroNomeGrupo("Elétrica", grupos, "g1")).toBe("Já existe um grupo com esse nome.");
  });
  it("conta as rotinas de cada grupo", () => {
    const m = rotinasPorGrupo(rotinas);
    expect(m.get("g1")).toBe(1);
    expect(m.get("g2")).toBe(1);
    expect(m.size).toBe(2);
  });
  it("filtra a biblioteca pelo grupo, pelas rotinas sem grupo e busca pelo nome do grupo", () => {
    const nomes = new Map(grupos.map(g => [g.id, g.nome]));
    expect(filtrarRotinasBiblioteca(rotinas, { ...FILTROS_BIBLIOTECA_VAZIOS, grupo: "g2" }, nomes).map(r => r.titulo)).toEqual(["Reaperto de bornes"]);
    expect(filtrarRotinasBiblioteca(rotinas, { ...FILTROS_BIBLIOTECA_VAZIOS, grupo: SEM_GRUPO }, nomes).map(r => r.titulo)).toEqual(["Inspeção visual"]);
    expect(filtrarRotinasBiblioteca(rotinas, { ...FILTROS_BIBLIOTECA_VAZIOS, busca: "climatizacao" }, nomes).map(r => r.titulo)).toEqual(["Limpeza de filtro"]);
    expect(filtrarRotinasBiblioteca(rotinas, FILTROS_BIBLIOTECA_VAZIOS, nomes)).toHaveLength(3);
  });
});
