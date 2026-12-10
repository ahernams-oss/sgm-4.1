import { describe, expect, it } from "vitest";
import { erroValidacaoFuncionario } from "@/lib/validacaoFuncionario";

const dadosValidos = {
  nome: "Maria Silva",
  cpf: "529.982.247-25",
  dataNascimento: "1990-05-10",
  cargoId: "cargo-1",
};

describe("erroValidacaoFuncionario", () => {
  it("aceita CPF não informado", () => {
    expect(erroValidacaoFuncionario({ ...dadosValidos, cpf: "" })).toBeNull();
  });

  it("aceita data de nascimento não informada", () => {
    expect(erroValidacaoFuncionario({ ...dadosValidos, dataNascimento: "" })).toBeNull();
  });

  it("aceita cargo não informado", () => {
    expect(erroValidacaoFuncionario({ ...dadosValidos, cargoId: "" })).toBeNull();
  });

  it("continua validando o CPF quando ele é informado", () => {
    expect(erroValidacaoFuncionario({ ...dadosValidos, cpf: "111.111.111-11" })).toBe(
      "CPF inválido. Verifique o número informado.",
    );
  });

  it("mantém o nome obrigatório", () => {
    expect(erroValidacaoFuncionario({ ...dadosValidos, nome: " " })).toBe("Informe o nome.");
  });
});
