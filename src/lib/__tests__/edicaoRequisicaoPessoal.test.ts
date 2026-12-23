import { describe, expect, it } from "vitest";
import { podeEditarRequisicaoPessoal } from "../edicaoRequisicaoPessoal";
import { cargoEditaRpQualquerStatus } from "../permissoes";

describe("edição de requisição de pessoal", () => {
  it.each(["Pendente", "Em Análise", "Aprovada", "Reprovada", "Suspensa", "Concluída", "Cancelada"])(
    "libera o Diretor Geral no status %s, independentemente do processo seletivo",
    (status) => expect(podeEditarRequisicaoPessoal(status, cargoEditaRpQualquerStatus("Diretor Geral Lasant"))).toBe(true),
  );
  it.each(["Aprovada", "Reprovada", "Concluída", "Cancelada"])(
    "mantém o bloqueio dos demais no status %s",
    (status) => expect(podeEditarRequisicaoPessoal(status, false)).toBe(false),
  );
  it.each(["Pendente", "Em Análise", "Suspensa"])(
    "preserva a edição comum no status %s",
    (status) => expect(podeEditarRequisicaoPessoal(status, false)).toBe(true),
  );
  it.each(["Pendente", "Em Análise", "Aprovada", "Reprovada", "Suspensa", "Concluída", "Cancelada"])(
    "libera o Coordenador Administrativo no status %s",
    (status) => expect(podeEditarRequisicaoPessoal(status, cargoEditaRpQualquerStatus("Coordenador Administrativo Lasant"))).toBe(true),
  );
  it.each(["Gerente Executivo Lasant", "Coordenador Técnico Lasant", "COORDENADOR ADMINISTRATIVO"])(
    "não estende a exceção ao cargo %s",
    (cargo) => expect(podeEditarRequisicaoPessoal("Aprovada", cargoEditaRpQualquerStatus(cargo))).toBe(false),
  );
});