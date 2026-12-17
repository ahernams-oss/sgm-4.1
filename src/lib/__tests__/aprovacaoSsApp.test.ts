import { describe, expect, it } from "vitest";
import { bloqueioAprovacaoSS, dadosAprovacaoSS, prioridadeDaOs } from "../aprovacaoSsApp";

const ss = {
  id: "ss-1", numero: 40, situacao: "Aguardando aprovação", cliente_id: "c1", cliente_nome: "UPA",
  local_id: "l1", local_descricao: "Bloco A", pavimento_id: "p1", pavimento_descricao: "Térreo",
  setor_id: "s1", setor_descricao: "Recepção", descricao_servicos: "Trocar lâmpada",
  solicitante_nome: "Maria", historico: [{ situacao: "Aguardando aprovação", data: "2026-12-17T10:00:00.000Z", usuario: "Maria" }],
};
const aprovador = { id: "u1", nome: "Anselmo", matricula: "7", ramal: "21", telefone: "219", limite_aprovacao_os: 500 };

describe("aprovação de SS pelo aplicativo", () => {
  it("usuário sem limite de aprovação não aprova", () => {
    expect(bloqueioAprovacaoSS("Aguardando aprovação", true, 0)).toMatch(/limite/);
    expect(bloqueioAprovacaoSS("Aguardando aprovação", true, null)).toMatch(/limite/);
  });

  it("perfil sem a permissão de aprovar SS não aprova, mesmo com limite", () => {
    expect(bloqueioAprovacaoSS("Aguardando aprovação", false, 1000)).toMatch(/permissão/);
  });

  it("só aprova solicitação que ainda aguarda aprovação", () => {
    expect(bloqueioAprovacaoSS("Aprovada", true, 1000)).toMatch(/não está mais aguardando/);
    expect(bloqueioAprovacaoSS("Aguardando aprovação", true, 1000)).toBeNull();
  });

  it("a prioridade da O.S. acompanha a da solicitação", () => {
    expect(prioridadeDaOs("Emergencial")).toBe("A: IMEDIATA");
    expect(prioridadeDaOs("Urgente")).toBe("B: URGENTE");
    expect(prioridadeDaOs("Normal")).toBe("C: NORMAL");
  });

  it("aprova a SS preservando o histórico e abre a O.S. ligada a ela", () => {
    const r = dadosAprovacaoSS(ss, aprovador, "Urgente", "  Executar à noite ", new Date("2026-12-17T21:00:00.000Z"));
    expect(r.solicitacao).toMatchObject({ situacao: "Aprovada", prioridade: "Urgente", ressalva_aprovacao: "Executar à noite" });
    expect(r.solicitacao.historico).toHaveLength(2);
    expect(r.solicitacao.historico[1]).toEqual({ situacao: "Aprovada", data: "2026-12-17T21:00:00.000Z", usuario: "Anselmo" });
    expect(r.ordem).toMatchObject({
      solicitacao_id: "ss-1", solicitacao_numero: 40, cliente_id: "c1", situacao: "Aberta",
      prioridade: "B: URGENTE", ressalva_aprovacao: "Executar à noite", operador_id: "u1", solicitante: "Maria",
    });
  });
});
