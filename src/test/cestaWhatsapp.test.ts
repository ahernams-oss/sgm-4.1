import { describe, expect, it, vi, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { telefoneWhatsappCesta } from "@/lib/cestaWhatsapp";
import { enviarCartaoCestaServidor } from "@/lib/cestaWhatsapp.server";

vi.mock("@/lib/cestaNatal", () => ({ formatarRetiradaKit: (data: string, hora: string) => `${data} ${hora}`, criarPdfCartoesCesta: vi.fn(async () => ({ output: () => "data:application/pdf;base64,JVBERi0=" })) }));
afterEach(() => vi.unstubAllGlobals());

function banco(whatsapp: string | null, acesso = true, permitido = true) {
  return { rpc: async () => ({ data: permitido, error: null }), from: (tabela: string) => {
    const dados = tabela === "cestas_natal" ? { funcionario_id: "f1", codigo: "0123456789abcdef0123456789abcdef", controle: 451, campanha: "Natal 2026", data_retirada: "2026-12-14" } : tabela === "funcionarios" ? (acesso ? { nome: "Ademilson", telefone_whatsapp: whatsapp, telefone: "21999999999", cliente_id: "c1" } : null) : { nome: "Unidade" };
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: dados, error: null }) }) }) };
  } } as unknown as SupabaseClient;
}

describe("Cartão por WhatsApp", () => {
  it("usa o WhatsApp cadastrado e normaliza DDI brasileiro", () => {
    expect(telefoneWhatsappCesta("(21) 99999-9999")).toBe("5521999999999");
    expect(telefoneWhatsappCesta("+55 21 99999-9999")).toBe("5521999999999");
    expect(telefoneWhatsappCesta("+55 ")).toBeNull();
  });
  it("não envia sem WhatsApp, mesmo com telefone comum", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    expect((await enviarCartaoCestaServidor(banco(null), "cartao", "token-teste")).status).toBe("falhou");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("bloqueia funcionário fora do acesso do usuário", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    await expect(enviarCartaoCestaServidor(banco("21999999999", false), "cartao", "token-teste")).rejects.toThrow("sem acesso");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("exige permissão da campanha", async () => {
    await expect(enviarCartaoCestaServidor(banco("21999999999", true, false), "cartao", "token-teste")).rejects.toThrow("Sem permissão");
  });
  it("envia apenas o cartão individual para o telefone da ficha", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 })); vi.stubGlobal("fetch", fetchMock);
    expect((await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste")).status).toBe("aceito");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://plugsend.uazapi.com/send/media", expect.objectContaining({ body: expect.stringContaining('"number":"5521999999999"') }));
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ body: expect.stringContaining('"docName":"cartao-451.pdf"') }));
  });
  it("não repete automaticamente uma tentativa incerta", async () => {
    const fetchMock = vi.fn(async () => { throw new Error("Timeout"); }); vi.stubGlobal("fetch", fetchMock);
    expect((await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste")).status).toBe("incerto");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});