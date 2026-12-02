import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { executarDuplicacaoPlanoPmoc } from "./duplicarPlanoPmoc.server";

const planoId = "bb567b67-230f-48c2-a57d-b70e643d162d";
const input = { planoId, titulo: "PMOC — Cópia" };
const client = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient<Database>;

describe("duplicação de plano PMOC", () => {
  it("duplica o plano selecionado em uma chamada transacional e retorna a cópia", async () => {
    const resultado = { plano: { id: "novo", titulo: input.titulo }, atividadesCopiadas: 3 };
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: resultado, error: null });
    expect(await executarDuplicacaoPlanoPmoc(client(rpc), input)).toEqual(resultado);
    expect(rpc).toHaveBeenNthCalledWith(2, "pmoc_duplicar_plano", { _plano_id: planoId, _titulo: input.titulo });
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("exige permissão de criar PMOC antes de duplicar", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    await expect(executarDuplicacaoPlanoPmoc(client(rpc), input)).rejects.toThrow("permissão");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("has_module", { _modulo: "pmoc.criar" });
  });
  it("não grava quando a consulta de permissão falha", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "falha" } });
    await expect(executarDuplicacaoPlanoPmoc(client(rpc), input)).rejects.toThrow("permissão");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("não apresenta sucesso quando a duplicação é recusada pelo escopo", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: null, error: { message: "Sem acesso ao cliente" } });
    await expect(executarDuplicacaoPlanoPmoc(client(rpc), input)).rejects.toThrow("Sem acesso ao cliente");
  });
  it("rejeita título vazio antes de consultar ou gravar", async () => {
    const rpc = vi.fn();
    await expect(executarDuplicacaoPlanoPmoc(client(rpc), { planoId, titulo: "   " })).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});