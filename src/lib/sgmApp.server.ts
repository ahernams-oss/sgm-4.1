// Apoio às operações do aplicativo de celular. Tudo roda com a sessão do próprio usuário,
// então o escopo de clientes e as permissões do SGM valem igual ao site.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { apiError } from "@/lib/api-route";
import { formatNumeroAno } from "@/lib/formatNumero";

type Db = SupabaseClient<Database>;
const texto = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export async function temModulo(db: Db, modulo: string): Promise<boolean> {
  const { data, error } = await db.rpc("has_module", { _modulo: modulo });
  if (error) throw error;
  return data === true;
}

export async function temModuloPrefixo(db: Db, prefixo: string): Promise<boolean> {
  const { data, error } = await db.rpc("has_module_prefix", { _prefixo: prefixo });
  if (error) throw error;
  return data === true;
}

export async function usuarioAtual(db: Db) {
  const { data: id, error } = await db.rpc("current_usuario_id");
  if (error) throw error;
  if (typeof id !== "string" || !id) throw apiError(403, "Seu usuário não foi identificado no SGM. Saia e entre novamente.");
  const { data: usuario, error: erroUsuario } = await db
    .from("usuarios")
    .select("id, nome, email, matricula, ramal, telefone, limite_aprovacao_os, ativo")
    .eq("id", id)
    .maybeSingle();
  if (erroUsuario) throw erroUsuario;
  if (!usuario || usuario.ativo === false) throw apiError(403, "Usuário inativo. Procure o administrador do sistema.");
  return usuario;
}

/** Aplica a pesquisa livre: número exato quando só há dígitos, senão cliente ou descrição. */
export function filtroBusca(busca: string | undefined): { numero?: number; termo?: string } {
  const limpo = (busca ?? "").replace(/[,()*%\\"]/g, " ").trim();
  if (!limpo) return {};
  const numero = /^#?\s*(\d{1,9})(?:-\d{4})?$/.exec(limpo);
  if (numero) return { numero: Number(numero[1]) };
  return { termo: limpo };
}

export function localCompleto(r: { local_descricao: unknown; pavimento_descricao: unknown; setor_descricao: unknown }) {
  return [r.local_descricao, r.pavimento_descricao, r.setor_descricao].map(texto).filter(Boolean).join(" · ");
}

function historico(v: unknown) {
  if (!Array.isArray(v)) return [];
  return v
    .filter((h): h is Record<string, unknown> => h !== null && typeof h === "object")
    .map((h) => ({ situacao: texto(h["situacao"]), data: texto(h["data"]), usuario: texto(h["usuario"]) }));
}

type LinhaSS = Pick<
  Database["public"]["Tables"]["solicitacoes_servicos"]["Row"],
  | "id" | "numero" | "cliente_nome" | "local_descricao" | "pavimento_descricao" | "setor_descricao"
  | "descricao_servicos" | "situacao" | "prioridade" | "solicitante_nome" | "created_at" | "imagens"
>;

export const COLUNAS_SS =
  "id, numero, cliente_nome, local_descricao, pavimento_descricao, setor_descricao, descricao_servicos, situacao, prioridade, solicitante_nome, created_at, imagens";

const imagens = (v: unknown) => (Array.isArray(v) ? v.filter((u): u is string => typeof u === "string" && u.startsWith("https://")) : []);

export function resumoSS(r: LinhaSS) {
  return {
    id: r.id,
    numero: formatNumeroAno(r.numero, r.created_at),
    cliente: texto(r.cliente_nome),
    local: localCompleto(r),
    descricao: texto(r.descricao_servicos),
    situacao: texto(r.situacao),
    prioridade: texto(r.prioridade),
    solicitante: texto(r.solicitante_nome),
    criadaEm: texto(r.created_at),
    fotos: imagens(r.imagens).length,
  };
}

export const detalheSSExtras = (r: Record<string, unknown>) => ({
  tipo: texto(r["tipo"]),
  equipamento: texto(r["equipamento_nome"]),
  observacoes: texto(r["observacoes"]),
  ressalva: texto(r["ressalva_aprovacao"]),
  imagens: imagens(r["imagens"]),
  historico: historico(r["historico"]),
});

export const COLUNAS_OS =
  "id, numero, solicitacao_numero, cliente_nome, local_descricao, pavimento_descricao, setor_descricao, descricao_servicos, situacao, prioridade, servico, created_at";

type LinhaOS = Pick<
  Database["public"]["Tables"]["ordens_servico"]["Row"],
  | "id" | "numero" | "solicitacao_numero" | "cliente_nome" | "local_descricao" | "pavimento_descricao"
  | "setor_descricao" | "descricao_servicos" | "situacao" | "prioridade" | "servico" | "created_at"
>;

export function resumoOS(r: LinhaOS) {
  return {
    id: r.id,
    numero: formatNumeroAno(r.numero, r.created_at),
    solicitacao: r.solicitacao_numero ? formatNumeroAno(r.solicitacao_numero, r.created_at) : "",
    cliente: texto(r.cliente_nome),
    local: localCompleto(r),
    descricao: texto(r.descricao_servicos),
    situacao: texto(r.situacao),
    prioridade: texto(r.prioridade),
    servico: texto(r.servico),
    criadaEm: texto(r.created_at),
  };
}

const dataHora = (d: unknown, h: unknown) => [texto(d), texto(h)].filter(Boolean).join(" ");

export const detalheOSExtras = (r: Record<string, unknown>) => ({
  categoria: texto(r["categoria"]),
  solicitante: texto(r["solicitante"]),
  inicio: dataHora(r["data_inicio"], r["hora_inicio"]),
  termino: dataHora(r["data_termino"], r["hora_termino"]),
  ressalva: texto(r["ressalva_aprovacao"]),
  conclusao: texto(r["descricao_conclusao"]),
  profissionais: Array.isArray(r["profissionais"])
    ? r["profissionais"]
        .map((p) => (p !== null && typeof p === "object" ? texto((p as Record<string, unknown>)["nome"]) : texto(p)))
        .filter(Boolean)
    : [],
  historico: historico(r["historico"]),
});

/** Registra a alteração na auditoria do SGM em nome de quem chamou; nunca interrompe a operação. */
export async function auditarApp(
  request: Request,
  registro: { modulo: string; acao: string; entidadeId: string; descricao: string; antes?: unknown; depois?: unknown },
) {
  try {
    const { edgeFunctions } = await import("@/lib/edge/registry");
    const mod = await edgeFunctions["audit-write"]?.();
    if (!mod) return;
    const headers = new Headers({ "Content-Type": "application/json" });
    for (const nome of ["authorization", "x-forwarded-for", "cf-connecting-ip"]) {
      const valor = request.headers.get(nome);
      if (valor) headers.set(nome, valor);
    }
    await mod.default(
      new Request(request.url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          modulo: registro.modulo,
          acao: registro.acao,
          entidade_id: registro.entidadeId,
          entidade_descricao: registro.descricao,
          dados_antes: registro.antes ?? null,
          dados_depois: registro.depois ?? null,
          user_agent: request.headers.get("user-agent"),
        }),
      }),
    );
  } catch (erro) {
    console.warn("[app] auditoria não registrada", erro);
  }
}
