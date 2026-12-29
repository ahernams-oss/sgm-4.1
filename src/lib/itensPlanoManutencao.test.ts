import { describe, expect, it } from "vitest";
import { contratoDoPlano, itensExecutados, quantidadeDigitada, resumoItensPlano, tabelaDoContrato, type ItemPlano } from "./itensPlanoManutencao";

const item = (id: string, quantidade: number): ItemPlano =>
  ({ id, codigo: `LST${id}`, descricao: "Inspecionar", unidade: "un", valorUnitario: 1.33, quantidade });

describe("itens do plano de manutenção", () => {
  it("reproduz os valores da O.S. 221478: 14 itens de 48 un a R$ 1,33 com BDI 10,67%", () => {
    const itens = Array.from({ length: 14 }, (_, i) => item(String(767 + i), 48));
    expect(resumoItensPlano(itens, "10,67")).toEqual({ itens: 893.76, bdi: 10.67, valorBdi: 95.36, total: 989.12 });
  });

  it("calcula a execução pela quantidade executada, não pela prevista", () => {
    const executados = itensExecutados([item("1", 48), item("2", 48)], { "1": "10,5" });
    expect(executados.map((i) => [i.quantidadeExecutada, i.valorTotal])).toEqual([[10.5, 13.97], [0, 0]]);
    const resumo = resumoItensPlano(executados.map((i) => ({ valorUnitario: i.valorUnitario, quantidade: i.quantidadeExecutada })), 0);
    expect(resumo.total).toBe(13.97);
  });

  it("trata quantidade vazia, inválida ou negativa como zero", () => {
    expect([quantidadeDigitada(""), quantidadeDigitada("abc"), quantidadeDigitada("-3"), quantidadeDigitada("2,5")]).toEqual([0, 0, 0, 2.5]);
  });

  it("usa o contrato indicado no plano e, sem correspondência, o primeiro do cliente", () => {
    const contratos = [{ numero: "10/2026", mesSco: "3", anoSco: "2026" }, { numero: "42/2026", mesSco: "", anoSco: "" }];
    expect(contratoDoPlano(contratos, " 42/2026 ")?.numero).toBe("42/2026");
    expect(contratoDoPlano(contratos, "99/2020")?.numero).toBe("10/2026");
    expect(tabelaDoContrato(contratos[0])).toEqual({ mes: 3, ano: 2026 });
    expect(tabelaDoContrato(contratos[1])).toBeNull();
  });
});
