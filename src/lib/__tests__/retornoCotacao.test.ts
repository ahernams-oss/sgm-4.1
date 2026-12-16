import { describe, expect, it } from "vitest";
import { acaoRetornoCotacao, lerSolicitacaoRetorno, observacaoRetorno } from "@/lib/retornoCotacao";

describe("retorno da cotação para Aguardando Aprovação", () => {
  it("quem tem a permissão no perfil pode concluir o retorno", () => {
    expect(acaoRetornoCotacao({ status: "Revisão de Confirmação", temOrdemCompra: false, podeRetornar: true })).toBe("retornar");
  });

  it("quem não tem a permissão só pode solicitar", () => {
    expect(acaoRetornoCotacao({ status: "Revisão de Confirmação", temOrdemCompra: false, podeRetornar: false })).toBe("solicitar");
  });

  it("só vale no status Revisão de Confirmação", () => {
    for (const status of ["Em Andamento", "Aguardando Aprovação", "Finalizada", "Cancelada"]) {
      expect(acaoRetornoCotacao({ status, temOrdemCompra: false, podeRetornar: true })).toBe("indisponivel");
    }
  });

  it("não vale depois de emitida a ordem de compra", () => {
    expect(acaoRetornoCotacao({ status: "Revisão de Confirmação", temOrdemCompra: true, podeRetornar: true })).toBe("indisponivel");
  });

  it("lê a solicitação gravada e ignora conteúdo inválido", () => {
    expect(lerSolicitacaoRetorno(null)).toBeNull();
    expect(lerSolicitacaoRetorno({ motivo: "x" })).toBeNull();
    expect(lerSolicitacaoRetorno({ solicitanteId: "1", solicitanteNome: "Ana", motivo: "Valor errado", em: "2026-12-16T10:00:00Z" }))
      .toEqual({ solicitanteId: "1", solicitanteNome: "Ana", motivo: "Valor errado", em: "2026-12-16T10:00:00Z" });
  });

  it("registra no histórico quem solicitou e o motivo", () => {
    expect(observacaoRetorno(7, " Valor errado ", { solicitanteId: "1", solicitanteNome: "Ana", motivo: "", em: "x" }))
      .toBe("COT-0007 retornada para Aguardando Aprovação (solicitado por Ana). Motivo: Valor errado");
  });
});
