import { describe, expect, it } from "vitest";
import { podeEditarRequisicaoPessoal } from "../edicaoRequisicaoPessoal";
import { cargoEhDiretorGeral } from "../permissoes";

describe("edição de requisição de pessoal", () => {
  it.each(["Pendente", "Em Análise", "Aprovada", "Reprovada", "Suspensa", "Concluída", "Cancelada"])(
    "libera o Diretor Geral no status %s, independentemente do processo seletivo",
    (status) => expect(podeEditarRequisicaoPessoal(status, cargoEhDiretorGeral("Diretor Geral Lasant"))).toBe(true),
  );
  it.each(["Aprovada", "Reprovada", "Concluída", "Cancelada"])(
    "mantém o bloqueio dos demais no status %s",
    (status) => expect(podeEditarRequisicaoPessoal(status, false)).toBe(false),
  );
  it.each(["Pendente", "Em Análise", "Suspensa"])(
    "preserva a edição comum no status %s",
    (status) => expect(podeEditarRequisicaoPessoal(status, false)).toBe(true),
  );
  it.each(["Gerente Executivo Lasant", "Coordenador Administrativo Lasant", "Coordenador Técnico Lasant"])(
    "não estende a exceção ao cargo %s",
    (cargo) => expect(podeEditarRequisicaoPessoal("Aprovada", cargoEhDiretorGeral(cargo))).toBe(false),
  );
});