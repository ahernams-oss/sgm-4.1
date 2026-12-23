import { describe, expect, it } from "vitest";
import {
  campanhaAceitaEnvio, erroConclusaoRecadastramento, hojeBrasil, motivoBloqueioEnvio, situacaoRecadastramento,
} from "../recadastramentoFuncionarios";

const aberta = { status: "aberta" as const, prazo: "2027-01-31" };
const doc = (tipo_documento: string, status: "pendente" | "aprovado" | "recusado", created_at: string) => ({ tipo_documento, status, created_at });

describe("recadastramento de funcionários", () => {
  it("só libera o envio com a campanha aberta e dentro do prazo, inclusive no último dia", () => {
    expect(campanhaAceitaEnvio(aberta, "2027-01-31")).toBe(true);
    expect(campanhaAceitaEnvio(aberta, "2027-02-01")).toBe(false);
    expect(campanhaAceitaEnvio({ status: "aberta", prazo: null }, "2030-01-01")).toBe(true);
    expect(campanhaAceitaEnvio({ status: "encerrada", prazo: null }, "2027-01-01")).toBe(false);
    expect(campanhaAceitaEnvio(null, "2027-01-01")).toBe(false);
  });

  it("trava o envio de quem já concluiu, quando a campanha é encerrada e quando o prazo vence", () => {
    expect(motivoBloqueioEnvio(aberta, null, "2027-01-10")).toBeNull();
    expect(motivoBloqueioEnvio(aberta, "em_andamento", "2027-01-10")).toBeNull();
    expect(motivoBloqueioEnvio(aberta, "concluido", "2027-01-10")).toMatch(/já concluiu/);
    expect(motivoBloqueioEnvio({ status: "encerrada", prazo: null }, "em_andamento", "2027-01-10")).toMatch(/encerrado/);
    expect(motivoBloqueioEnvio(aberta, "em_andamento", "2027-02-01")).toMatch(/prazo/);
    expect(motivoBloqueioEnvio(null, null, "2027-01-10")).toMatch(/Não há recadastramento/);
  });

  it("não deixa concluir sem documento nem com documento recusado ainda não reenviado", () => {
    expect(erroConclusaoRecadastramento([])).toMatch(/ao menos um documento/);
    expect(erroConclusaoRecadastramento([doc("RG", "recusado", "2027-01-02"), doc("CPF", "pendente", "2027-01-02")])).toMatch(/RG/);
    expect(erroConclusaoRecadastramento([doc("RG", "recusado", "2027-01-02"), doc("RG", "pendente", "2027-01-03")])).toBeNull();
    expect(erroConclusaoRecadastramento([doc("RG", "aprovado", "2027-01-02")])).toBeNull();
  });

  it("classifica a situação do funcionário pelo envio e pela conferência", () => {
    const r = (status: "em_andamento" | "concluido", pendentes: number, aprovados: number, recusados: number) =>
      ({ status, total: pendentes + aprovados + recusados, pendentes, aprovados, recusados });
    expect(situacaoRecadastramento(null)).toBe("nao_iniciado");
    expect(situacaoRecadastramento(r("em_andamento", 2, 0, 0))).toBe("em_andamento");
    expect(situacaoRecadastramento(r("em_andamento", 1, 1, 1))).toBe("pendencia");
    expect(situacaoRecadastramento(r("concluido", 1, 2, 0))).toBe("aguardando");
    expect(situacaoRecadastramento(r("concluido", 0, 3, 1))).toBe("aprovado");
  });

  it("usa o dia do Brasil, não o dia UTC", () => {
    expect(hojeBrasil(new Date("2027-02-01T02:00:00Z"))).toBe("2027-01-31");
  });
});
