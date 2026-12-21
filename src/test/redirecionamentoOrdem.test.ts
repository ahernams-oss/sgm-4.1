import { describe, expect, it } from "vitest";
import { itensRedirecionadosDaOrdem, motivosRedirecionamento, PREFIXO_REDIRECIONAMENTO } from "@/lib/redirecionamentoOrdem";

const coelho = { fornecedorId: "coelho", fornecedorNome: "COELHO E FILHO" };
const lle = { fornecedorId: "lle", fornecedorNome: "L. L. E. FERRAGENS LTDA" };
const fita = { itemId: "fita", descricao: "FITA ISOLANTE ANTICHAMA 19MM X 10M" };
const tubo = { itemId: "tubo", descricao: "TUBO SOLDÁVEL (6M) 20MM" };

describe("itensRedirecionadosDaOrdem", () => {
  it("mostra o vencedor original e a justificativa quando a ordem saiu para outro fornecedor", () => {
    const itens = itensRedirecionadosDaOrdem(
      { fornecedorId: "lle", itens: [fita], observacoes: `${PREFIXO_REDIRECIONAMENTO}${fita.descricao} (Pedido mínimo não atingido)` },
      { fornecedorVencedorId: "coelho", itensVencedores: [{ itemId: "fita", ...coelho }], propostas: [coelho, lle] },
    );
    expect(itens).toEqual([{ itemId: "fita", descricao: fita.descricao, fornecedorOriginal: "COELHO E FILHO", motivo: "Pedido mínimo não atingido" }]);
  });

  it("não marca a ordem emitida para o próprio vencedor", () => {
    expect(itensRedirecionadosDaOrdem(
      { fornecedorId: "coelho", itens: [fita], observacoes: "" },
      { fornecedorVencedorId: "coelho", itensVencedores: [{ itemId: "fita", ...coelho }], propostas: [coelho, lle] },
    )).toEqual([]);
  });

  it("na aprovação por item marca só os itens que trocaram de fornecedor", () => {
    const itens = itensRedirecionadosDaOrdem(
      { fornecedorId: "lle", itens: [fita, tubo], observacoes: `${PREFIXO_REDIRECIONAMENTO}${tubo.descricao} (Sem estoque; prazo longo)` },
      { fornecedorVencedorId: "", itensVencedores: [{ itemId: "fita", ...lle }, { itemId: "tubo", ...coelho }], propostas: [coelho, lle] },
    );
    expect(itens).toEqual([{ itemId: "tubo", descricao: tubo.descricao, fornecedorOriginal: "COELHO E FILHO", motivo: "Sem estoque; prazo longo" }]);
  });

  it("usa o vencedor único da cotação quando não há vencedores por item", () => {
    const itens = itensRedirecionadosDaOrdem(
      { fornecedorId: "lle", itens: [fita], observacoes: null },
      { fornecedorVencedorId: "coelho", itensVencedores: [], propostas: [coelho, lle] },
    );
    expect(itens).toEqual([{ itemId: "fita", descricao: fita.descricao, fornecedorOriginal: "COELHO E FILHO", motivo: "" }]);
  });

  it("não marca ordem sem cotação ou cotação sem vencedor", () => {
    expect(itensRedirecionadosDaOrdem({ fornecedorId: "lle", itens: [fita] }, undefined)).toEqual([]);
    expect(itensRedirecionadosDaOrdem({ fornecedorId: "lle", itens: [fita] }, { fornecedorVencedorId: "", itensVencedores: [] })).toEqual([]);
  });
});

describe("motivosRedirecionamento", () => {
  it("separa o motivo de cada item", () => {
    const m = motivosRedirecionamento(
      `${PREFIXO_REDIRECIONAMENTO}${fita.descricao} (Pedido mínimo não atingido); ${tubo.descricao} (Sem estoque)`,
      [fita.descricao, tubo.descricao],
    );
    expect(m.get(fita.descricao)).toBe("Pedido mínimo não atingido");
    expect(m.get(tubo.descricao)).toBe("Sem estoque");
  });
});
