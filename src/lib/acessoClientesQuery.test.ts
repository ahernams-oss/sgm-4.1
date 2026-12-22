import { beforeEach, describe, expect, it, vi } from "vitest";
import { carregarClientesLiberados, MSG_SEM_SESSAO_CLIENTES } from "./acessoClientesQuery";
import { filtrarClientesPermitidos } from "./acessoClientes";

const { rpc, range, getSession } = vi.hoisted(() => ({ rpc: vi.fn(), range: vi.fn(), getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, auth: { getSession } } }));

describe("liberação de clientes pela sessão", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpc.mockReturnValue({ range });
    getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
  });
  it("inclui o novo MGI quando o banco libera os clientes do Diretor Geral Lasant", async () => {
    const mgi = "fe477264-d4a1-4358-9193-0c013bd979b8";
    range.mockResolvedValue({ data: ["anterior", mgi], error: null });
    const ids = await carregarClientesLiberados();
    expect(rpc).toHaveBeenCalledWith("sgm_clientes_acesso_atual");
    expect(filtrarClientesPermitidos([{ id: "anterior" }, { id: mgi }], ids, c => c.id)).toHaveLength(2);
    expect(ids).toContain(mgi);
  });
  it("não libera o MGI para outros cargos quando a sessão só autoriza o cliente anterior", async () => {
    range.mockResolvedValue({ data: ["anterior"], error: null });
    expect(filtrarClientesPermitidos([{ id: "anterior" }, { id: "mgi" }], await carregarClientesLiberados(), c => c.id)).toEqual([{ id: "anterior" }]);
  });
  it("lista vazia continua sem liberar clientes", async () => {
    range.mockResolvedValue({ data: [], error: null });
    expect(filtrarClientesPermitidos([{ id: "mgi" }], await carregarClientesLiberados(), c => c.id)).toEqual([]);
  });
  it("carrega mais de mil IDs sem truncar a liberação", async () => {
    const primeira = Array.from({ length: 1000 }, (_, i) => `cliente-${i}`);
    range.mockResolvedValueOnce({ data: primeira, error: null }).mockResolvedValueOnce({ data: ["mgi"], error: null });
    expect(await carregarClientesLiberados()).toEqual([...primeira, "mgi"].sort((a, b) => a.localeCompare(b)));
    expect(range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });
  it("ordena os IDs localmente sem solicitar uma coluna inexistente na função", async () => {
    range.mockResolvedValue({ data: ["cliente-z", "cliente-a"], error: null });
    expect(await carregarClientesLiberados()).toEqual(["cliente-a", "cliente-z"]);
  });
  it("sem sessão não consulta o banco como visitante", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    await expect(carregarClientesLiberados()).rejects.toThrow(MSG_SEM_SESSAO_CLIENTES);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("não transforma falha da consulta em liberação geral", async () => {
    range.mockResolvedValue({ data: null, error: new Error("Sessão inválida") });
    await expect(carregarClientesLiberados()).rejects.toThrow("Sessão inválida");
  });
});