import { describe, expect, it } from "vitest";
import { responsaveisDoCliente } from "./responsavelPlanoManutencao";

const funcionarios = [
  { nome: "Zélia", clienteId: "andarai", status: "Ativo" },
  { nome: "Álvaro", clienteId: "andarai", status: "Férias" },
  { nome: "Bruno", clienteId: "outro", status: "Ativo" },
  { nome: "Carla", clienteId: "andarai", status: "Inativo" },
  { nome: "Davi", clienteId: "andarai", status: "Ativo", dataDemissao: "2026-01-10" },
];

describe("responsaveisDoCliente", () => {
  it("lista só os funcionários em atividade vinculados ao cliente do plano", () => {
    expect(responsaveisDoCliente(funcionarios, "andarai").map(o => o.descricao)).toEqual(["Álvaro", "Zélia"]);
  });
  it("mantém o responsável já gravado, mesmo fora do cliente", () => {
    expect(responsaveisDoCliente(funcionarios, "andarai", "Bruno").map(o => o.descricao)).toEqual(["Álvaro", "Bruno", "Zélia"]);
  });
  it("sem cliente não lista ninguém", () => {
    expect(responsaveisDoCliente(funcionarios, "")).toEqual([]);
  });
});
