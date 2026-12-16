import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequisicaoProvider, useRequisicoes, type Requisicao } from "./RequisicaoContext";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), aviso: vi.fn(), dados: [] as unknown[] }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.dados }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/lib/providerGate", () => ({ useProviderGate: () => false, useActivateProvider: vi.fn() }));
vi.mock("@/lib/supabaseHelper", () => ({ fetchAll: vi.fn(), insertRow: vi.fn(), updateRow: mocks.update }));
vi.mock("@/lib/notificacaoRP", () => ({ enviarNotificacaoRP: mocks.aviso }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));

function editar() {
  let update!: ReturnType<typeof useRequisicoes>["updateRequisicao"];
  function Consumidor() { update = useRequisicoes().updateRequisicao; return null; }
  renderToStaticMarkup(createElement(RequisicaoProvider, { children: createElement(Consumidor) }));
  return update("rp-1", { atividadesCargo: "Texto atualizado" });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.dados = [{ id: "rp-1", numero: 45, status: "Aprovada", aprovadoPor: "Aprovador original", historicoStatus: [{ status: "Aprovada" }] } as Requisicao];
  mocks.update.mockResolvedValue(true);
  mocks.rpc.mockResolvedValue({ data: true, error: null });
});

describe("gravação de RP com processo seletivo", () => {
  it.each(["Aprovada", "Reprovada", "Concluída", "Cancelada"])("grava como Diretor Geral sem mudar o status %s nem a aprovação", async (status) => {
    mocks.dados = [{ ...(mocks.dados[0] as Requisicao), status }];
    expect(await editar()).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("is_diretor_geral");
    expect(mocks.update).toHaveBeenCalledWith("requisicoes", "rp-1", expect.objectContaining({
      status, atividades_cargo: "Texto atualizado", aprovado_por: "Aprovador original", historico_status: [{ status: "Aprovada" }],
    }));
  });
  it("recusa a edição protegida quando o banco não confirma o cargo", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect(await editar()).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("recusa a edição protegida quando a verificação falha", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("Sem sessão") });
    expect(await editar()).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("não confirma nem notifica uma gravação recusada", async () => {
    mocks.update.mockResolvedValue(false);
    expect(await editar()).toBe(false);
    expect(mocks.aviso).not.toHaveBeenCalled();
  });
});