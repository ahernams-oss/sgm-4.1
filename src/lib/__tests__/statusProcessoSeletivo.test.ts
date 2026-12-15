import { describe, expect, it } from "vitest";
import { statusProcessoSeletivo } from "@/lib/statusProcessoSeletivo";

describe("status do processo seletivo", () => {
  it("mostra cancelado quando a requisição vinculada foi cancelada", () => {
    expect(statusProcessoSeletivo([], "Cancelada")).toBe("cancelado");
    expect(statusProcessoSeletivo([{ etapaAtual: "liberacao" }], "Cancelada")).toBe("cancelado");
  });

  it("mantém em andamento enquanto a requisição não foi cancelada", () => {
    expect(statusProcessoSeletivo([], "Aprovada")).toBe("em_andamento");
    expect(statusProcessoSeletivo([{ etapaAtual: "entrevista_tecnica" }], undefined)).toBe("em_andamento");
    expect(statusProcessoSeletivo([{ etapaAtual: "liberacao" }], "Aprovada")).toBe("liberacao");
  });

  it("preserva concluído quando já houve contratação finalizada", () => {
    expect(statusProcessoSeletivo([{ contratacaoFinalizada: true }], "Cancelada")).toBe("concluido");
  });
});

import { contarIndicadoresPS } from "@/components/ProcessoSeletivoKPIs";

describe("indicadores de candidatos", () => {
  it("não conta como em andamento o candidato de processo cancelado", () => {
    const candidatos = [
      { etapaAtual: "entrevista_tecnica", processoCancelado: true },
      { etapaAtual: "entrevista_tecnica" },
      { contratacaoFinalizada: true, processoCancelado: true },
    ];
    expect(contarIndicadoresPS(candidatos)).toMatchObject({ total: 3, ativos: 1, liberados: 1 });
  });
});
