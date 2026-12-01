import { describe, it, expect } from "vitest";
import { linhasMapeamentoEstrutura } from "./mapeamentoEstrutura";

const loc = (descricao: string, pavimentos: any[]) => ({ descricao, pavimentos } as any);

describe("linhasMapeamentoEstrutura", () => {
  it("gera uma linha por setor mantendo a hierarquia", () => {
    const r = linhasMapeamentoEstrutura([{ nome: "B", locais: [loc("L1", [{ descricao: "Térreo", setores: [{ descricao: "S2" }, { descricao: "S1" }] }])] }]);
    expect(r).toEqual([
      { cliente: "B", local: "L1", pavimento: "Térreo", setor: "S1" },
      { cliente: "B", local: "L1", pavimento: "Térreo", setor: "S2" },
    ]);
  });
  it("mantém clientes e pavimentos sem filhos com —", () => {
    const r = linhasMapeamentoEstrutura([{ nome: "Z", locais: [] }, { nome: "A", locais: [loc("L", [{ descricao: "P", setores: [] }])] }]);
    expect(r).toEqual([
      { cliente: "A", local: "L", pavimento: "P", setor: "—" },
      { cliente: "Z", local: "—", pavimento: "—", setor: "—" },
    ]);
  });
});
