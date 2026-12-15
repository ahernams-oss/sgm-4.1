import { describe, expect, it } from "vitest";
import { statusRequisicaoDaCotacao } from "@/lib/statusCotacaoRequisicao";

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
});
