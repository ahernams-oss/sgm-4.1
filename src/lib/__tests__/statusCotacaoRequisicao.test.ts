import { describe, expect, it } from "vitest";
import { cotacaoVigenteDaRequisicao, statusRequisicaoDaCotacao } from "@/lib/statusCotacaoRequisicao";

describe("status da requisição vinculada à cotação", () => {
  it("mantém Em Cotação enquanto a cotação está Em Andamento", () => {
    expect(statusRequisicaoDaCotacao("Em Andamento")).toBe("Em Cotação");
  });

  it("marca Aguardando Aprovação quando a cotação é enviada para aprovação", () => {
    expect(statusRequisicaoDaCotacao("Aguardando Aprovação")).toBe("Aguardando Aprovação");
  });

  it("marca Aprovada quando a cotação entra em Revisão de Confirmação", () => {
    expect(statusRequisicaoDaCotacao("Revisão de Confirmação")).toBe("Aprovada");
  });

  it("marca Pedido Emitido quando a cotação é Finalizada", () => {
    expect(statusRequisicaoDaCotacao("Finalizada")).toBe("Pedido Emitido");
  });

  it("devolve a requisição para Enviada quando somente a cotação é Cancelada", () => {
    expect(statusRequisicaoDaCotacao("Cancelada")).toBe("Enviada");
  });

  it("ignora a cotação cancelada ao procurar a cotação vigente da requisição", () => {
    const cancelada = { id: "c26", requisicaoId: "rc25", status: "Cancelada" as const };
    expect(cotacaoVigenteDaRequisicao([cancelada], "rc25")).toBeUndefined();
    const nova = { id: "c39", requisicaoId: "rc25", status: "Em Andamento" as const };
    expect(cotacaoVigenteDaRequisicao([cancelada, nova], "rc25")).toBe(nova);
    expect(cotacaoVigenteDaRequisicao([cancelada, nova], "outra")).toBeUndefined();
  });
});
