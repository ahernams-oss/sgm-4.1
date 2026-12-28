import { describe, expect, it } from "vitest";
import { aplicarReenvio } from "./reenvioRequisicao";

describe("Reenvio de requisição recusada", () => {
  const recusada = {
    id: "r1", status: "Recusada", justificativa: "Reposição",
    itens: [{ id: "a", descricao: "Alicate", especificacaoTecnica: "" }],
    historicoStatus: [
      { status: "Enviada", dataHora: "2026-12-28T15:43:00Z", usuario: "Angelo", observacao: "Solicitação criada" },
      { status: "Recusada", dataHora: "2026-12-28T16:51:00Z", usuario: "Comprador", observacao: "Material solicitado está sem especificação." },
    ],
  };

  it("o registro reenviado leva os itens corrigidos, volta para Enviada e mantém o histórico", () => {
    const corrigidos = [{ id: "a", descricao: "Alicate", especificacaoTecnica: "Universal 8 pol. isolado 1000V" }, { id: "b", descricao: "Trena", especificacaoTecnica: "5 m" }];
    const reenviada = aplicarReenvio(recusada, { itens: corrigidos }, "Angelo", "2026-12-28T17:21:00Z");
    expect(reenviada.itens).toEqual(corrigidos);
    expect(reenviada.status).toBe("Enviada");
    expect(reenviada.justificativa).toBe("Reposição");
    expect(reenviada.historicoStatus).toHaveLength(3);
    expect(reenviada.historicoStatus[2]).toEqual({ status: "Enviada", dataHora: "2026-12-28T17:21:00Z", usuario: "Angelo", observacao: "Requisição corrigida e reenviada" });
  });
});
