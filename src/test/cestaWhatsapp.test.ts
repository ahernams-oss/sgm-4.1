import { describe, expect, it, vi, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { telefoneWhatsappCesta, MENSAGEM_CESTA_NATAL } from "@/lib/cestaWhatsapp";
import { enviarCartaoCestaServidor } from "@/lib/cestaWhatsapp.server";

vi.mock("@/lib/cestaNatal", () => ({ formatarRetiradaKit: (data: string, hora: string) => `${data} ${hora}`, criarPdfCartoesCesta: vi.fn(async () => ({ output: () => "data:application/pdf;base64,JVBERi0=" })) }));
afterEach(() => vi.unstubAllGlobals());

function banco(whatsapp: string | null, acesso = true, permitido = true) {
  return { rpc: async () => ({ data: permitido, error: null }), from: (tabela: string) => {
    const dados = tabela === "cestas_natal" ? { funcionario_id: "f1", codigo: "0123456789abcdef0123456789abcdef", controle: 451, campanha: "Natal 2026", data_retirada: "2026-12-14" } : tabela === "funcionarios" ? (acesso ? { nome: "Ademilson", telefone_whatsapp: whatsapp, telefone: "21999999999", cliente_id: "c1" } : null) : { nome: "Unidade" };
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: dados, error: null }) }) }) };
  } } as unknown as SupabaseClient;
}

const ok = async () => new Response(JSON.stringify({ success: true }), { status: 200 });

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
  it("envia a mensagem de orientação antes do cartão, para o telefone da ficha", async () => {
    const ordem: string[] = [];
    const fetchMock = vi.fn(async (url: string) => { ordem.push(url); return ok(); });
    vi.stubGlobal("fetch", fetchMock);
    expect((await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste")).status).toBe("aceito");
    expect(ordem).toEqual(["https://plugsend.uazapi.com/send/text", "https://plugsend.uazapi.com/send/media"]);
    expect(fetchMock).toHaveBeenCalledWith("https://plugsend.uazapi.com/send/text", expect.objectContaining({ body: expect.stringContaining('"number":"5521999999999"') }));
    expect(fetchMock).toHaveBeenCalledWith("https://plugsend.uazapi.com/send/media", expect.objectContaining({ body: expect.stringContaining('"docName":"cartao-451.pdf"') }));
  });
  it("reproduz o texto aprovado da campanha na mensagem enviada", async () => {
    const fetchMock = vi.fn(async () => ok()); vi.stubGlobal("fetch", fetchMock);
    await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste");
    const corpo = String((fetchMock.mock.calls[0]?.[1] as { body?: string } | undefined)?.body ?? "");
    for (const trecho of ["Olá, Colaboradores Lasant!", "Preparamos uma cesta de Natal para cada colaborador", "documento de identificação com foto em que conste o seu CPF", "Feliz Natal!", "LASANT CONSTRUÇÕES - 2026"]) {
      expect(corpo).toContain(trecho);
    }
    expect(corpo).toContain(JSON.stringify(MENSAGEM_CESTA_NATAL).slice(1, -1));
  });
  it("confirma o envio quando a mensagem e o cartão são aceitos", async () => {
    const fetchMock = vi.fn(async () => ok()); vi.stubGlobal("fetch", fetchMock);
    const retorno = await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste");
    expect(retorno.status).toBe("aceito");
    expect(retorno.mensagem).not.toContain("mensagem de orientação");
  });
  it("avisa quando o cartão saiu mas a mensagem não foi confirmada", async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/send/text")
      ? new Response(JSON.stringify({ error: "bad request" }), { status: 400 })
      : ok());
    vi.stubGlobal("fetch", fetchMock);
    const retorno = await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste");
    expect(retorno.status).toBe("aceito");
    expect(retorno.mensagem).toContain("mensagem de orientação");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("traz a falha do cartão quando o WhatsApp recusa o PDF", async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/send/media")
      ? new Response(JSON.stringify({ error: "nope" }), { status: 400 })
      : ok());
    vi.stubGlobal("fetch", fetchMock);
    const retorno = await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste");
    expect(retorno.status).toBe("falhou");
    expect(retorno.mensagem).toContain("recusou o envio");
  });
  it("não repete automaticamente uma tentativa incerta", async () => {
    const fetchMock = vi.fn(async () => { throw new Error("Timeout"); }); vi.stubGlobal("fetch", fetchMock);
    expect((await enviarCartaoCestaServidor(banco("21999999999"), "cartao", "token-teste")).status).toBe("incerto");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

import { pausaEnvioCestaMs } from "@/lib/cestaWhatsapp";
import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("pausaEnvioCestaMs", () => {
  i2("espera 10 s entre envios do mesmo bloco", () => { e2(pausaEnvioCestaMs(0)).toBe(10_000); e2(pausaEnvioCestaMs(3)).toBe(10_000); e2(pausaEnvioCestaMs(5)).toBe(10_000); });
  i2("espera entre 90 e 150 s após cada 5 envios", () => { e2(pausaEnvioCestaMs(4, () => 0)).toBe(90_000); e2(pausaEnvioCestaMs(9, () => 1)).toBe(150_000); });
});
