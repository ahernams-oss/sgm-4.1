import { describe, expect, it } from "vitest";
import { agruparPorTipoEquipamento, SEM_TIPO_EQUIPAMENTO, tipoEquipamentoDaAtividade } from "../quadroAtividadesPmoc";

const rotinas = [
  { titulo: "1A - CARENAGEM - MENSAL", descricao: "Limpar carenagens", tipoEquipamento: "SPLIT HI-WALL" },
  { titulo: "10A - DRENAGEM - MENSAL", descricao: "Limpar bandeja", tipoEquipamento: "SPLIT HI-WALL" },
  { titulo: "2C - FILTRAGEM - SEMESTRAL", descricao: "Trocar filtros", tipoEquipamento: "SPLIT HI-WALL" },
  { titulo: "ACJ - 1A - CARENAGEM - MENSAL", descricao: "Limpar gabinete", tipoEquipamento: "AR DE JANELA" },
  { titulo: "12A - DESEMPENHO - MENSAL", descricao: "Medir split", tipoEquipamento: "SPLIT HI-WALL" },
  { titulo: "12A - DESEMPENHO - MENSAL", descricao: "Medir janela", tipoEquipamento: "AR DE JANELA" },
  { titulo: "Rotina avulsa", descricao: "", tipoEquipamento: "" },
];
const at = (descricao: string, periodicidade = "Mensal", equipamentoNome = "") => ({ descricao, periodicidade, equipamentoNome });

describe("quadro de atividades PMOC por tipo de equipamento", () => {
  it("separa as atividades pelo tipo de equipamento da rotina de origem", () => {
    const grupos = agruparPorTipoEquipamento([
      at("1A - CARENAGEM - MENSAL — Limpar carenagens"),
      at("ACJ - 1A - CARENAGEM - MENSAL — Limpar gabinete"),
      at("10A - DRENAGEM - MENSAL — Limpar bandeja"),
    ], rotinas);
    expect(grupos.map(g => [g.tipo, g.atividades.length])).toEqual([["AR DE JANELA", 1], ["SPLIT HI-WALL", 2]]);
  });

  it("distingue rotinas de mesmo título pelo texto completo e não adivinha quando o título é ambíguo", () => {
    expect(tipoEquipamentoDaAtividade(at("12A - DESEMPENHO - MENSAL — Medir janela"), rotinas)).toBe("AR DE JANELA");
    expect(tipoEquipamentoDaAtividade(at("12A - DESEMPENHO - MENSAL — texto editado"), rotinas)).toBe(SEM_TIPO_EQUIPAMENTO);
    expect(tipoEquipamentoDaAtividade(at("1A - CARENAGEM - MENSAL — texto editado"), rotinas)).toBe("SPLIT HI-WALL");
  });

  it("usa o equipamento da atividade manual e deixa as sem tipo por último", () => {
    const grupos = agruparPorTipoEquipamento([
      at("Rotina avulsa"),
      at("Inspeção geral", "Mensal", "Chiller"),
      at("ACJ - 1A - CARENAGEM - MENSAL — Limpar gabinete"),
    ], rotinas);
    expect(grupos.map(g => g.tipo)).toEqual(["AR DE JANELA", "Chiller", SEM_TIPO_EQUIPAMENTO]);
  });

  it("ordena cada tipo por periodicidade e depois pelo código, com 2 antes de 10", () => {
    const [grupo] = agruparPorTipoEquipamento([
      at("2C - FILTRAGEM - SEMESTRAL — Trocar filtros", "Semestral"),
      at("10A - DRENAGEM - MENSAL — Limpar bandeja"),
      at("1A - CARENAGEM - MENSAL — Limpar carenagens"),
    ], rotinas);
    expect(grupo?.atividades.map(a => a.descricao.split(" ")[0])).toEqual(["1A", "10A", "2C"]);
  });
});

import { SEM_GRUPO_MANUTENCAO, segmentarPorGrupoManutencao } from "../quadroAtividadesPmoc";

describe("quadro de atividades PMOC por grupo de manutenção", () => {
  const nomes = new Map([["g1", "Mecânica"], ["g2", "Elétrica"]]);
  const bib = [
    { titulo: "1A - CARENAGEM", descricao: "Limpar", tipoEquipamento: "SPLIT", grupoId: "g1" },
    { titulo: "2A - COMANDO", descricao: "Testar", tipoEquipamento: "SPLIT", grupoId: "g2" },
    { titulo: "3A - FILTRO", descricao: "Lavar", tipoEquipamento: "SPLIT", grupoId: "" },
  ];
  it("divide pelo grupo da rotina de origem, em ordem alfabética e sem grupo por último", () => {
    const seg = segmentarPorGrupoManutencao([at("3A - FILTRO — Lavar"), at("1A - CARENAGEM — Limpar"), at("2A - COMANDO — Testar"), at("Avulsa")], bib, nomes);
    expect(seg.map(s => [s.grupo, s.atividades.length])).toEqual([["Elétrica", 1], ["Mecânica", 1], [SEM_GRUPO_MANUTENCAO, 2]]);
  });
  it("não divide quando nenhuma atividade tem grupo", () => {
    expect(segmentarPorGrupoManutencao([at("3A - FILTRO — Lavar"), at("Avulsa")], bib, nomes)).toEqual([]);
  });
});
