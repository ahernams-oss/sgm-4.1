import { describe, expect, it } from "vitest";
import { mesmaUnidade, opcoesUnidades } from "@/lib/unidadeRequisicao";

const ATUAL = "Ministério da Gestão e da Inovação em Serviços Públicos - MGI";
const ANTIGA = "Ministério da Gestão e da Inovação em Serviços Públicos -MGI";

describe("filtro de unidades da Requisição de Pessoal", () => {
  it("mostra uma só opção para o mesmo cliente, com o nome do cadastro atual", () => {
    expect(opcoesUnidades([ATUAL], [ANTIGA, ATUAL])).toEqual([ATUAL]);
  });
  it("a opção única encontra as requisições das duas grafias", () => {
    expect(mesmaUnidade(ANTIGA, ATUAL)).toBe(true);
    expect(mesmaUnidade("ministerio da gestao e da inovacao em servicos publicos – mgi", ATUAL)).toBe(true);
  });
  it("não junta clientes diferentes", () => {
    expect(mesmaUnidade("UPA Rocha Miranda", "UPA Madureira")).toBe(false);
    expect(opcoesUnidades(["UPA Madureira"], ["UPA Rocha Miranda"])).toEqual(["UPA Madureira", "UPA Rocha Miranda"]);
  });
  it("mantém filtrável a unidade usada em requisição sem cadastro atual", () => {
    expect(opcoesUnidades([], ["Unidade Extinta"])).toEqual(["Unidade Extinta"]);
  });
});
