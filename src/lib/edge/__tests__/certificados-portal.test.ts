import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({
  tipoAcesso: "funcionario",
  certificado: null as Record<string, unknown> | null,
  inseridos: [] as Record<string, unknown>[],
  uploads: [] as string[],
  removidos: [] as string[],
  excluidos: 0,
}));
vi.mock("@/lib/edge/djwt", () => ({ verify: async () => ({ sub: "cred" }), create: vi.fn(), getNumericDate: vi.fn() }));
vi.mock("@/lib/edge/bcrypt", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  storage: { from: () => ({
    upload: async (path: string) => { estado.uploads.push(path); return { error: null }; },
    remove: async (paths: string[]) => { estado.removidos.push(...paths); return { error: null }; },
    download: async () => ({ data: new Blob(["%PDF-1.4"], { type: "application/pdf" }), error: null }),
  }) },
  from: (tabela: string) => {
    const resultado = () => {
      if (tabela === "portal_credenciais") return { data: { id: "cred", cpf: "12345678901", ativo: true, tipo_acesso: estado.tipoAcesso, funcionario_id: "func-1" }, error: null };
      if (tabela === "funcionarios") return { data: { status: "Ativo" }, error: null };
      if (tabela === "funcionarios_certificados") return { data: estado.certificado, error: null };
      return { data: null, error: null };
    };
    const cadeia: Record<string, unknown> = {
      select: () => cadeia, eq: () => cadeia, order: () => cadeia,
      maybeSingle: async () => resultado(),
      insert: async (linha: Record<string, unknown>) => { if (tabela === "funcionarios_certificados") estado.inseridos.push(linha); return { error: null }; },
      delete: () => { estado.excluidos++; return cadeia; },
      then: (resolver: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(resolver),
    };
    return cadeia;
  },
}) }));

let handler: (req: Request) => Response | Promise<Response>;
beforeAll(async () => {
  vi.stubEnv("PORTAL_JWT_SECRET", "segredo-exclusivo-teste-certificados");
  handler = (await import("../fns/portal-api/index")).default;
});
beforeEach(() => {
  Object.assign(estado, { tipoAcesso: "funcionario", certificado: null, inseridos: [], uploads: [], removidos: [], excluidos: 0 });
});

const chamar = (body: Record<string, unknown>) => handler(new Request("http://portal.test", {
  method: "POST", headers: { "content-type": "application/json", "x-portal-token": "t" }, body: JSON.stringify(body),
}));
const pdf = `data:application/pdf;base64,${btoa("%PDF-1.4 certificado")}`;

describe("certificados no Portal de RH", () => {
  it("grava o certificado no cadastro do funcionário da sessão, ignorando ID enviado pelo navegador", async () => {
    const r = await chamar({ action: "func-certificado-enviar", titulo: "NR-10", arquivo_base64: pdf, nome_arquivo: "nr10.pdf", funcionario_id: "outro" });
    expect(r.status).toBe(200);
    expect(estado.inseridos[0]).toMatchObject({ funcionario_id: "func-1", titulo: "NR-10", arquivo_tipo: "application/pdf" });
    expect(estado.uploads[0]).toMatch(/^func-1\//);
  });
  it("recusa arquivo que não é PDF nem imagem, mesmo com nome de PDF", async () => {
    const r = await chamar({ action: "func-certificado-enviar", titulo: "NR-10", arquivo_base64: btoa("PK\u0003\u0004 zip"), nome_arquivo: "x.pdf" });
    expect(r.status).toBe(400);
    expect(estado.inseridos).toHaveLength(0);
    expect(estado.uploads).toHaveLength(0);
  });
  it("exige o nome do curso", async () => {
    const r = await chamar({ action: "func-certificado-enviar", titulo: " ", arquivo_base64: pdf });
    expect(r.status).toBe(400);
    expect(estado.uploads).toHaveLength(0);
  });
  it("não abre nem exclui certificado de outro funcionário", async () => {
    estado.certificado = { id: "c1", funcionario_id: "func-2", arquivo_path: "func-2/a.pdf", arquivo_nome: "a.pdf", titulo: "X" };
    expect((await chamar({ action: "func-certificado-arquivo", id: "c1" })).status).toBe(404);
    expect((await chamar({ action: "func-certificado-excluir", id: "c1" })).status).toBe(404);
    expect(estado.excluidos).toBe(0);
    expect(estado.removidos).toHaveLength(0);
  });
  it("exclui o próprio certificado e o arquivo", async () => {
    estado.certificado = { id: "c1", funcionario_id: "func-1", arquivo_path: "func-1/a.pdf", arquivo_nome: "a.pdf", titulo: "X" };
    expect((await chamar({ action: "func-certificado-excluir", id: "c1" })).status).toBe(200);
    expect(estado.removidos).toEqual(["func-1/a.pdf"]);
  });
  it("candidato não acessa certificados", async () => {
    estado.tipoAcesso = "candidato";
    expect((await chamar({ action: "func-certificados-list" })).status).toBe(403);
  });
});
