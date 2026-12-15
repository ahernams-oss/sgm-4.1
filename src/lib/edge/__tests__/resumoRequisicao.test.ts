import { describe, expect, it } from "vitest";
import { emailsCompras, resumoRequisicao } from "@/lib/edge/fns/send-email-compras/resumoRequisicao";

describe("resumo da solicitação de compra por e-mail", () => {
  it("usa o E-mail Compras cadastrado, aceitando mais de um endereço", () => {
    expect(emailsCompras("ecompras@lasant.com.br")).toEqual(["ecompras@lasant.com.br"]);
    expect(emailsCompras("A@x.com; b@y.com, a@x.com")).toEqual(["a@x.com", "b@y.com"]);
  });

  it("não tem destino quando o campo está vazio ou inválido", () => {
    expect(emailsCompras("")).toEqual([]);
    expect(emailsCompras(null)).toEqual([]);
    expect(emailsCompras("sem-arroba")).toEqual([]);
  });

  it("resume a solicitação com número, dados e itens gravados", () => {
    const r = resumoRequisicao({
      numero: 128,
      data_criacao: "2026-12-15T18:26:00.000Z",
      solicitante: "João Silva",
      centro_custo_nome: "Jardim Botânico",
      local_entrega: "Almoxarifado",
      urgencia: "Urgente",
      prazo_desejado: "2026-12-20",
      justificativa: "Reposição",
      itens: [{ descricao: "Cabo 2,5 mm²", quantidade: 1200.5, unidadeMedida: "M", fabricanteNome: "Prysmian" }],
    });
    expect(r.pedido).toBe("128/2026");
    expect(r.dataSolicitacao).toContain("15/12/2026");
    expect(r.dataSolicitacao).toContain("15:26");
    expect(r.prioridade).toBe("URGENTE");
    expect(r.entregaPrevista).toBe("20/12/2026");
    expect(r.itens).toEqual([{ descricao: "Cabo 2,5 mm²", quantidade: "1.200,5", unidade: "M", fabricante: "Prysmian" }]);
    expect(r.itensOmitidos).toBe(0);
  });

  it("limita a lista a 50 itens e informa quantos ficaram de fora", () => {
    const itens = Array.from({ length: 53 }, (_, i) => ({ descricao: `Item ${i}`, quantidade: 1, unidadeMedida: "UN" }));
    const r = resumoRequisicao({ numero: 1, itens });
    expect(r.itens).toHaveLength(50);
    expect(r.itensOmitidos).toBe(3);
  });
});
