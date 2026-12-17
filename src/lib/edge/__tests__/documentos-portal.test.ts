import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ quantidade: 1, ordem: [] as string[], notificar: vi.fn() }));
vi.mock("@/lib/notificacaoRP.server", () => ({ notificarRpServidor: estado.notificar }));
vi.mock("@/lib/edge/djwt", () => ({ verify: async () => ({ sub: "cred-teste" }), create: vi.fn(), getNumericDate: vi.fn() }));
vi.mock("@/lib/edge/bcrypt", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  storage: { from: () => ({ upload: async () => { estado.ordem.push("arquivo"); return { error: null }; } }) },
  from: (tabela: string) => {
    const resultado = () => {
      if (tabela === "portal_credenciais") return { data: { id: "cred-teste", cpf: "12345678901", ativo: true, tipo_acesso: "candidato", processo_seletivo_id: "ps-teste" }, error: null };
      if (tabela === "processos_seletivos") return { data: [{ id: "ps-teste", numero: 40, data_criacao: "16/12/2026", requisicao_id: "rp-teste", candidatos: [{ id: "cand-teste", cpf: "12345678901", nome: "Candidato teste" }] }], error: null };
      return { data: null, error: null, count: estado.quantidade };
    };
    const cadeia = {
      select: () => cadeia, eq: () => cadeia,
      maybeSingle: async () => resultado(),
      insert: async () => { estado.ordem.push(tabela); return { error: null }; },
      then: (resolver: (valor: ReturnType<typeof resultado>) => unknown) => Promise.resolve(resultado()).then(resolver),
    };
    return cadeia;
  },
}) }));

let handler: (req: Request) => Response | Promise<Response>;
beforeAll(async () => {
  vi.stubEnv("PORTAL_JWT_SECRET", "segredo-exclusivo-teste-documentos");
  handler = (await import("../fns/portal-api/index")).default;
});
beforeEach(() => {
  estado.quantidade = 1;
  estado.ordem = [];
  estado.notificar.mockReset().mockImplementation(async () => {
    estado.ordem.push("aviso");
    return { success: true, avisos: [] };
  });
});

async function chamar(body: Record<string, unknown>) {
  return handler(new Request("http://portal.test", { method: "POST", headers: { "content-type": "application/json", "x-portal-token": "token-teste" }, body: JSON.stringify(body) }));
}

describe("envio real do handler do portal com serviços isolados", () => {
  it("avisa depois de salvar um único documento, sem exigir o restante", async () => {
    const resposta = await chamar({ action: "cand-doc-upload", tipo_documento: "RG", nome_arquivo: "rg.pdf", arquivo_base64: "JVBERi0xLjQ=" });
    expect(resposta.status).toBe(200);
    expect(estado.ordem).toEqual(["arquivo", "portal_documentos_candidato", "aviso"]);
    expect(estado.notificar).toHaveBeenCalledWith(expect.anything(), "rp-teste", expect.stringContaining("Envio parcial de documentos"));
    expect(estado.notificar).toHaveBeenCalledWith(expect.anything(), "rp-teste", expect.stringContaining("Processo seletivo Nº: 40-2026\nCandidato: Candidato teste"));
  });
  it("avisa a conclusão separadamente", async () => {
    expect((await chamar({ action: "cand-doc-concluir" })).status).toBe(200);
    expect(estado.notificar).toHaveBeenCalledWith(expect.anything(), "rp-teste", expect.stringContaining("Envio de documentos concluído pelo candidato"));
    expect(estado.notificar).toHaveBeenCalledWith(expect.anything(), "rp-teste", expect.stringContaining("Processo seletivo Nº: 40-2026"));
  });
  it("não anuncia conclusão sem documentos", async () => {
    estado.quantidade = 0;
    expect((await chamar({ action: "cand-doc-concluir" })).status).toBe(400);
    expect(estado.notificar).not.toHaveBeenCalled();
  });
  it("mantém o documento salvo quando o WhatsApp falha", async () => {
    estado.notificar.mockResolvedValue({ success: false, avisos: ["Aviso não confirmado"] });
    const resposta = await chamar({ action: "cand-doc-upload", tipo_documento: "RG", arquivo_base64: "JVBERi0xLjQ=" });
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ ok: true, avisos: ["Aviso não confirmado"] });
    expect(estado.ordem).toContain("portal_documentos_candidato");
  });
});