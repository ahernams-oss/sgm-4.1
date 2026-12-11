import { describe, expect, it } from "vitest";
import { podeVisualizarValorOrcamento } from "./orcamentoSsVisibilidade";

describe("valor do orçamento da SS antes do envio", () => {
  it("oculta o valor em Orçamento Solicitado sem a permissão específica", () => {
    expect(podeVisualizarValorOrcamento("Orçamento Solicitado", false)).toBe(false);
  });

  it("mostra o valor em Orçamento Solicitado com a permissão específica", () => {
    expect(podeVisualizarValorOrcamento("Orçamento Solicitado", true)).toBe(true);
  });

  it("volta a proteger o valor quando uma revisão está sendo produzida", () => {
    expect(podeVisualizarValorOrcamento("Orçamento Solicitado", false)).toBe(false);
  });

  it.each(["Orçamento Disponível", "Aprovada", "Em execução", "Concluída", "Cancelada"])(
    "não exige a permissão depois do envio, na situação %s",
    (situacao) => {
      expect(podeVisualizarValorOrcamento(situacao, false)).toBe(true);
    },
  );
});
