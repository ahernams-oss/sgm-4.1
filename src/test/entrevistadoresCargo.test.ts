import { describe, expect, it } from "vitest";
import { entrevistadoresDoCargo, nomesEntrevistadores } from "@/lib/entrevistadoresCargo";
import { mensagemAgendamentoCandidato } from "@/lib/agendamentoEntrevistador";
import { situacaoEnvioVarios, type LinhaFila } from "@/lib/filaWhatsapp";

describe("quem entrevista: mais de um entrevistador por cargo", () => {
  it("devolve todos os entrevistadores do cargo, sem repetir", () => {
    const cargo = { entrevistadores: [{ id: "a", nome: "Ana" }, { id: "b", nome: "Bruno" }, { id: "a", nome: "Ana" }] };
    expect(entrevistadoresDoCargo(cargo)).toEqual([{ id: "a", nome: "Ana" }, { id: "b", nome: "Bruno" }]);
  });
  it("cargo antigo com um único entrevistador continua valendo", () => {
    expect(entrevistadoresDoCargo({ entrevistadores: [], entrevistadorFuncionarioId: "x", entrevistadorNome: "Leo" }))
      .toEqual([{ id: "x", nome: "Leo" }]);
    expect(entrevistadoresDoCargo({})).toEqual([]);
  });
  it("o aviso do agendamento cita todos os entrevistadores", () => {
    expect(nomesEntrevistadores([{ nome: "Ana" }, { nome: "Bruno" }, { nome: "Caio" }])).toBe("Ana, Bruno e Caio");
    const msg = mensagemAgendamentoCandidato({
      entrevistador: null, entrevistadores: ["Ana", "Bruno"], candidato: "João", processo: "1-2026",
      rp: 1, cargo: "ELETRICISTA", data: "2026-12-31", hora: "10:00", local: "Sede",
    });
    expect(msg).toContain("Entrevistadores: Ana e Bruno");
  });
});

describe("situação do envio a vários entrevistadores", () => {
  const linha = (p: Partial<LinhaFila>): LinhaFila => ({ id: "1", origem: "", referencia: "", status: "enviado", previsto_para: "2026-12-31T10:00:00Z", enviado_em: "2026-12-31T10:01:00Z", erro: null, ...p });
  it("só é enviado quando todos foram enviados", () => {
    expect(situacaoEnvioVarios([linha({}), linha({ id: "2", enviado_em: "2026-12-31T10:05:00Z" })])).toEqual({ tipo: "enviado", em: "2026-12-31T10:05:00Z" });
    expect(situacaoEnvioVarios([linha({}), linha({ id: "2", status: "pendente", enviado_em: null })]).tipo).toBe("fila");
  });
  it("uma falha aparece mesmo com os outros enviados", () => {
    expect(situacaoEnvioVarios([linha({}), linha({ id: "2", status: "falhou", enviado_em: null, erro: "Número inválido" })])).toEqual({ tipo: "falhou", erro: "Número inválido" });
  });
  it("sem linhas usa o registro antigo", () => {
    expect(situacaoEnvioVarios([], "2026-12-01T00:00:00Z")).toEqual({ tipo: "enviado", em: "2026-12-01T00:00:00Z" });
    expect(situacaoEnvioVarios([]).tipo).toBe("nenhum");
  });
});
