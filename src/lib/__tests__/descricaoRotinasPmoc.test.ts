import { describe, it, expect } from "vitest";
import { linhasDescricaoRotinas, SEM_DESCRICAO_ROTINA, gerarPdfPmocDescricaoRotinas } from "@/lib/gerarPdfPmoc";

const rot = (p: object) => ({ id: "1", titulo: "10A - DRENAGEM", tipoEquipamento: "SPLIT HI-WALL", tipoAtividade: "Preventiva", descricao: "Limpar bandeja.\nVerificar dreno.", checklistItens: [], periodicidadeSugerida: "Mensal", materiaisSugeridos: [], duracaoEstimada: "0,2", versao: 1, ativa: true, ...p });

describe("descrição das rotinas PMOC", () => {
  it("leva a descrição completa e os dados da rotina", () => {
    expect(linhasDescricaoRotinas([rot({})])).toEqual([{ titulo: "10A - DRENAGEM", dados: "SPLIT HI-WALL  |  Preventiva  |  Mensal  |  Duração: 0,2", descricao: "Limpar bandeja.\nVerificar dreno." }]);
  });
  it("rotina sem descrição continua no relatório, sinalizada", () => {
    const [l] = linhasDescricaoRotinas([rot({ descricao: "  ", tipoEquipamento: "", duracaoEstimada: "" })]);
    expect(l.descricao).toBe(SEM_DESCRICAO_ROTINA);
    expect(l.dados).toBe("Preventiva  |  Mensal");
  });
  it("gera o PDF com descrições longas em várias páginas", async () => {
    const longa = Array.from({ length: 60 }, (_, i) => `Passo ${i + 1}: verificar o componente e registrar.`).join("\n");
    const doc = await gerarPdfPmocDescricaoRotinas([rot({ descricao: longa }), rot({ titulo: "10B", descricao: longa })]);
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });
});
