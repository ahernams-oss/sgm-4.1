import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({
  campanha: null as Record<string, unknown> | null,
  envio: null as Record<string, unknown> | null,
  docs: [] as Record<string, unknown>[],
  inseridos: [] as Record<string, unknown>[],
  atualizados: [] as Record<string, unknown>[],
  uploads: [] as string[],
}));
vi.mock("@/lib/edge/djwt", () => ({ verify: async () => ({ sub: "cred" }), create: vi.fn(), getNumericDate: vi.fn() }));
vi.mock("@/lib/edge/bcrypt", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  storage: { from: () => ({
    upload: async (path: string) => { estado.uploads.push(path); return { error: null }; },
    remove: async () => ({ error: null }),
  }) },
  from: (tabela: string) => {
    const unico = () => {
      if (tabela === "portal_credenciais") return { data: { id: "cred", cpf: "12345678901", ativo: true, tipo_acesso: "funcionario", funcionario_id: "func-1" }, error: null };
      if (tabela === "funcionarios") return { data: { status: "Ativo" }, error: null };
      if (tabela === "funcionarios_recadastramento") return { data: estado.campanha, error: null };
      if (tabela === "funcionarios_recadastramento_envios") return { data: estado.envio, error: null };
      return { data: null, error: null };
    };
    const cadeia: Record<string, unknown> = {
      select: () => cadeia, eq: () => cadeia, order: () => cadeia, limit: () => cadeia,
      maybeSingle: async () => unico(),
      insert: async (linha: Record<string, unknown>) => { if (tabela === "funcionarios_recadastramento_documentos") estado.inseridos.push(linha); return { error: null }; },
      upsert: async () => ({ error: null }),
      update: (linha: Record<string, unknown>) => { estado.atualizados.push(linha); return cadeia; },
      then: (resolver: (v: unknown) => unknown) => Promise.resolve({
        data: tabela === "funcionarios_recadastramento_documentos" ? estado.docs : null, error: null,
      }).then(resolver),
    };
    return cadeia;
  },
}) }));

let handler: (req: Request) => Response | Promise<Response>;
beforeAll(async () => {
  vi.stubEnv("PORTAL_JWT_SECRET", "segredo-exclusivo-teste-recadastramento");
  handler = (await import("../fns/portal-api/index")).default;
});
beforeEach(() => {
  Object.assign(estado, {
    campanha: { id: "camp-1", titulo: "Recadastramento", prazo: null, status: "aberta" },
    envio: null, docs: [], inseridos: [], atualizados: [], uploads: [],
  });
});

const chamar = (body: Record<string, unknown>) => handler(new Request("http://portal.test", {
  method: "POST", headers: { "content-type": "application/json", "x-portal-token": "t" }, body: JSON.stringify(body),
}));
const pdf = `data:application/pdf;base64,${btoa("%PDF-1.4 documento")}`;
const enviar = () => chamar({ action: "func-recad-enviar", tipo_documento: "RG", arquivo_base64: pdf, nome_arquivo: "rg.pdf", funcionario_id: "outro" });

describe("recadastramento no Portal do Colaborador", () => {
  it("com a campanha aberta, grava o documento no funcionário da sessão", async () => {
    expect((await enviar()).status).toBe(200);
    expect(estado.inseridos[0]).toMatchObject({ campanha_id: "camp-1", funcionario_id: "func-1", tipo_documento: "RG" });
    expect(estado.uploads[0]).toMatch(/^func-1\/camp-1\//);
  });
  it("trava o envio depois que o funcionário conclui", async () => {
    estado.envio = { id: "e1", status: "concluido", concluido_em: "2027-01-05T10:00:00Z" };
    const r = await enviar();
    expect(r.status).toBe(403);
    expect(estado.uploads).toHaveLength(0);
  });
  it("trava o envio quando o RH encerra a campanha, mesmo para quem não concluiu", async () => {
    estado.campanha = { id: "camp-1", titulo: "Recadastramento", prazo: null, status: "encerrada" };
    estado.envio = { id: "e1", status: "em_andamento", concluido_em: null };
    expect((await enviar()).status).toBe(403);
    expect((await chamar({ action: "func-recad-concluir" })).status).toBe(403);
    expect(estado.uploads).toHaveLength(0);
    expect(estado.atualizados).toHaveLength(0);
  });
  it("trava o envio com o prazo vencido", async () => {
    estado.campanha = { id: "camp-1", titulo: "Recadastramento", prazo: "2020-01-01", status: "aberta" };
    expect((await enviar()).status).toBe(403);
  });
  it("não conclui sem documento e conclui quando há documento enviado", async () => {
    estado.envio = { id: "e1", status: "em_andamento", concluido_em: null };
    expect((await chamar({ action: "func-recad-concluir" })).status).toBe(400);
    estado.docs = [{ id: "d1", tipo_documento: "RG", status: "pendente", created_at: "2027-01-02", arquivo_path: "p", arquivo_nome: "rg.pdf" }];
    expect((await chamar({ action: "func-recad-concluir" })).status).toBe(200);
    expect(estado.atualizados[0]).toMatchObject({ status: "concluido" });
  });
});
