import { describe, it, expect } from "vitest";
import { linhasMapeamentoEstrutura, estruturaComContagem, estruturaPorPavimento } from "./mapeamentoEstrutura";

const loc = (descricao: string, pavimentos: any[]) => ({ descricao, pavimentos } as any);

describe("estruturaPorPavimento", () => {
  it("conta setores separadamente em cada pavimento", () => {
    const resultado = estruturaPorPavimento([{ nome: "MGI", locais: [loc("Palácio", [
      { descricao: "P1", setores: [{ descricao: "S1" }, { descricao: "S2" }] },
      { descricao: "P2", setores: [{ descricao: "S3" }] },
      { descricao: "P3", setores: [] },
    ])] }]);
    expect(resultado[0]?.locais[0]?.pavimentos.map(p => p.totalSetores)).toEqual([2, 1, 0]);
  });
  it("não funde pavimentos homônimos e conta registros sem nome", () => {
    const resultado = estruturaPorPavimento([{ nome: "MGI", locais: [loc("Palácio", [
      { descricao: "P1", setores: [{ descricao: "" }] },
      { descricao: "P1", setores: [{ descricao: "S" }, { descricao: "S" }] },
    ])] }]);
    expect(resultado[0]?.locais[0]?.pavimentos.map(p => p.totalSetores)).toEqual([1, 2]);
  });
});

describe("estruturaComContagem", () => {
  it("conta setores de todos os pavimentos por local", () => {
    const r = estruturaComContagem([{ nome: "Cliente", locais: [loc("Local", [
      { descricao: "P1", setores: [{ descricao: "S1" }, { descricao: "S2" }] },
      { descricao: "P2", setores: [{ descricao: "S3" }] },
    ])] }]);
    expect(r.grupos.map(g => g.totalSetores)).toEqual([3]);
  });
  it("soma o total geral entre locais e clientes", () => {
    const r = estruturaComContagem([
      { nome: "A", locais: [loc("L1", [{ descricao: "P", setores: [{ descricao: "S" }] }]), loc("L2", [{ descricao: "P", setores: [{ descricao: "S" }, { descricao: "S" }] }])] },
      { nome: "B", locais: [loc("L1", [{ descricao: "P", setores: [{ descricao: "S" }] }])] },
    ]);
    expect(r.totalSetores).toBe(4);
  });
  it("não conta níveis vazios como setores", () => {
    const r = estruturaComContagem([{ nome: "A", locais: [loc("L", [{ descricao: "P", setores: [] }])] }, { nome: "B" }]);
    expect(r.totalSetores).toBe(0);
    expect(r.grupos.map(g => g.totalSetores)).toEqual([0, 0]);
  });
  it("conta registros sem nome e não une locais homônimos", () => {
    const r = estruturaComContagem([{ nome: "A", locais: [loc("L", [{ descricao: "P", setores: [{ descricao: "" }] }]), loc("L", [{ descricao: "P", setores: [{ descricao: "S" }, { descricao: "S" }] }])] }]);
    expect(r.grupos.map(g => g.totalSetores)).toEqual([1, 2]);
    expect(r.totalSetores).toBe(3);
  });
});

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
