import { emSegundoPlano } from "@/lib/edge/segundoPlano";
import { createDenoSlot } from "@/lib/edge/deno-shim";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { createClient } from "@supabase/supabase-js";
import * as bcrypt from "@/lib/edge/bcrypt";
import { create, verify, getNumericDate } from "@/lib/edge/djwt";
import { exigirAcesso, pode, podeModulo } from "@/lib/edge/permissao";
import { MSG_SENHA_VAZADA, senhaVazada } from "../_shared/senha-vazada.ts";
import { arquivoEmBase64 } from "../_shared/arquivo-base64.ts";
import { mensagemDocumentosPortal } from "@/lib/documentosPortal";
import { MSG_SEM_PERMISSAO_DOCUMENTOS, PERMISSAO_APROVAR_DOCUMENTOS } from "@/lib/documentosCandidato";
import { BUCKET_RECADASTRAMENTO, TAMANHO_MAXIMO_RECADASTRAMENTO, erroConclusaoRecadastramento, hojeBrasil, motivoBloqueioEnvio } from "@/lib/recadastramentoFuncionarios";
import { conteudoAssinaturaTermo, erroAssinaturaTermo, idsFerramentasDoVinculo } from "@/lib/termoFerramentas";
import { BUCKET_CERTIFICADOS, MSG_EXCLUSAO_SO_GESTAO, TAMANHO_MAXIMO_CERTIFICADO, erroEnvioCertificado } from "@/lib/certificadosFuncionario";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-portal-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const JWT_SECRET = Deno.env.get("PORTAL_JWT_SECRET")!;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

let keyPromise: Promise<CryptoKey> | null = null;
function getKey() {
  if (!keyPromise) {
    keyPromise = crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  }
  return keyPromise;
}

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const normCpf = (v: string) => String(v || "").replace(/\D/g, "");
const validCpf = (cpf: string) => /^\d{11}$/.test(cpf);
const getIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || null;

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sign(payload: Record<string, unknown>) {
  return await create({ alg: "HS256", typ: "JWT" }, { ...payload, exp: getNumericDate(60 * 60) }, await getKey());
}
async function verifyToken(token: string): Promise<any | null> {
  try { return await verify(token, await getKey()); } catch { return null; }
}

async function log(cpf: string | null, credId: string | null, acao: string, sucesso: boolean, detalhes: unknown, req: Request) {
  try {
    await sb.from("portal_acessos_log").insert({
      cpf, credencial_id: credId, acao, sucesso, detalhes: detalhes as any,
      ip: getIp(req), user_agent: req.headers.get("user-agent"),
    });
  } catch (_) {}
}

/** Modo teste desligado: candidato só cria acesso com CPF e nascimento do processo seletivo. */
const PORTAL_TESTE_CANDIDATO = false;

/** Locate the candidate JSON entry across all processos_seletivos. */
async function findCandidato(cpf: string, dataNasc?: string | null) {
  const { data } = await sb.from("processos_seletivos").select("id, numero, data_criacao, requisicao_id, candidatos");
  if (!data) return null;
  for (const ps of data) {
    const list: any[] = Array.isArray(ps.candidatos) ? ps.candidatos : [];
    const idx = list.findIndex((c: any) => normCpf(c?.cpf) === cpf);
    if (idx >= 0) {
      if (dataNasc && list[idx]?.dataNascimento && list[idx].dataNascimento !== dataNasc) continue;
      return { processo_seletivo_id: ps.id, numero: ps.numero, data_criacao: ps.data_criacao, requisicao_id: ps.requisicao_id, candidato: list[idx], candidato_ref: list[idx]?.id || String(idx) };
    }
  }
  return null;
}

async function notificarPortalRecrutamento(cpf: string, evento: string) {
  try {
    const candidato = await findCandidato(cpf);
    if (!candidato?.requisicao_id) return ["Candidato sem requisição vinculada para avisar o WhatsApp Seleção."];
    const { notificarRpServidor } = await import("@/lib/notificacaoRP.server");
    const resultado = await notificarRpServidor(sb, candidato.requisicao_id,
      mensagemDocumentosPortal(evento, candidato.candidato.nome, candidato,
        new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })));
    if (!resultado.success) console.warn("Avisos do portal RH não confirmados:", resultado.avisos);
    return resultado.avisos;
  } catch {
    console.warn("Avisos do portal RH não enviados.");
    return ["Dados salvos, mas o aviso ao WhatsApp Seleção não foi confirmado."];
  }
}

// O aviso aguarda o intervalo de segurança do WhatsApp (minutos, com vários destinos); a resposta
// ao portal não espera por ele, senão o candidato recebe erro 524 com os dados já gravados.
function avisarRecrutamento(cpf: string, evento: string): void {
  emSegundoPlano("Aviso do portal RH", () => notificarPortalRecrutamento(cpf, evento));
}

/** Funcionário inativo (demitido/desligado) perde o acesso ao portal. */
async function funcionarioBloqueado(funcionarioId: string | null | undefined) {
  if (!funcionarioId) return false;
  const { data } = await sb.from("funcionarios").select("status").eq("id", funcionarioId).maybeSingle();
  if (!data) return true;
  return String(data.status || "").trim().toLowerCase() === "inativo";
}

async function requireAuth(req: Request) {
  const token = req.headers.get("x-portal-token") || "";
  const payload = await verifyToken(token);
  if (!payload) return null;
  const { data: cred } = await sb.from("portal_credenciais").select("*").eq("id", payload.sub as string).maybeSingle();
  if (!cred?.ativo) return null;
  if (cred.tipo_acesso === "funcionario" && (await funcionarioBloqueado(cred.funcionario_id))) return null;
  return cred;
}

// Anexos do portal: até 10 MB, só PDF e imagens (conferido pelo conteúdo).
const ANEXO_MAX = 10 * 1024 * 1024;
function tipoAnexo(bin: Uint8Array): string | null {
  if (bin.length < 4 || bin.length > ANEXO_MAX) return null;
  if (bin[0] === 0x25 && bin[1] === 0x50 && bin[2] === 0x44 && bin[3] === 0x46) return "application/pdf";
  if (bin[0] === 0xff && bin[1] === 0xd8) return "image/jpeg";
  if (bin[0] === 0x89 && bin[1] === 0x50 && bin[2] === 0x4e && bin[3] === 0x47) return "image/png";
  if (bin.length > 12 && bin[8] === 0x57 && bin[9] === 0x45 && bin[10] === 0x42 && bin[11] === 0x50) return "image/webp";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    // Ações administrativas: só usuários do SGM logados com acesso a RH.
    if (action.startsWith("admin-")) {
      const acesso = await exigirAcesso(req, (c) => podeModulo(c, "processos_seletivos", "funcionarios"));
      if (!acesso.ok) return acesso.resposta;
    }
    // Decidir sobre documentos e ficha do candidato exige permissão própria; ver e baixar não.
    if (action === "admin-cand-doc-status" || action === "admin-cand-ficha-status") {
      const acesso = await exigirAcesso(req, (c) => pode(c, PERMISSAO_APROVAR_DOCUMENTOS), MSG_SEM_PERMISSAO_DOCUMENTOS);
      if (!acesso.ok) return acesso.resposta;
    }

    // -------- SIGNUP (1º acesso) --------
    if (action === "signup") {
      const cpf = normCpf(body.cpf);
      const dataNasc = String(body.dataNascimento || "");
      const senha = String(body.senha || "");
      if (!validCpf(cpf) || !dataNasc || senha.length < 8)
        return json({ error: "CPF, data de nascimento e senha (mín. 8 caracteres) são obrigatórios." }, 400);
      if (await senhaVazada(senha)) return json({ error: MSG_SENHA_VAZADA }, 400);

      // Já existe?
      const { data: existente } = await sb.from("portal_credenciais").select("id").eq("cpf", cpf).maybeSingle();
      if (existente) return json({ error: "Este CPF já possui cadastro. Use 'Esqueci a senha' se necessário." }, 409);

      // Tenta como funcionário (busca tolerante a formato do CPF)
      const { data: funcs } = await sb.from("funcionarios")
        .select("id, nome, email, telefone_whatsapp, data_nascimento, status, cpf");
      const func = (funcs ?? []).find((f: any) => normCpf(f.cpf) === cpf);

      if (func) {
        if (String(func.status || "").trim().toLowerCase() === "inativo")
          return json({ error: "Funcionário inativo. Acesso ao portal bloqueado." }, 403);
        if (func.data_nascimento !== dataNasc)
          return json({ error: "Dados não conferem." }, 401);
        const hash = bcrypt.hashSync(senha, bcrypt.genSaltSync(10));
        const { data: cred, error } = await sb.from("portal_credenciais").insert({
          cpf, senha_hash: hash, tipo_acesso: "funcionario",
          funcionario_id: func.id, email: func.email, telefone: func.telefone_whatsapp,
        }).select().single();
        if (error) return json({ error: "Falha ao criar acesso." }, 500);
        await log(cpf, cred.id, "signup", true, { tipo: "funcionario" }, req);
        const token = await sign({ sub: cred.id, cpf, tipo: "funcionario" });
        return json({ token, tipo: "funcionario", nome: func.nome });
      }

      // Tenta como candidato
      // MODO TESTE: aceita o candidato mesmo com data de nascimento divergente
      // ou sem vínculo em processo seletivo.
      const cand = PORTAL_TESTE_CANDIDATO
        ? (await findCandidato(cpf, dataNasc)) ?? (await findCandidato(cpf))
        : await findCandidato(cpf, dataNasc);
      if (!cand && !PORTAL_TESTE_CANDIDATO)
        return json({ error: "CPF não localizado como funcionário nem candidato ativo." }, 404);
      const hash = bcrypt.hashSync(senha, bcrypt.genSaltSync(10));
      const { data: cred, error } = await sb.from("portal_credenciais").insert({
        cpf, senha_hash: hash, tipo_acesso: "candidato",
        processo_seletivo_id: cand?.processo_seletivo_id ?? null,
        candidato_ref: cand?.candidato_ref ?? null,
        email: cand?.candidato?.email ?? null,
        telefone: cand?.candidato?.telefone ?? cand?.candidato?.whatsapp ?? null,
      }).select().single();
      if (error) return json({ error: "Falha ao criar acesso." }, 500);
      await log(cpf, cred.id, "signup", true, { tipo: "candidato" }, req);
      const token = await sign({ sub: cred.id, cpf, tipo: "candidato" });
      return json({ token, tipo: "candidato", nome: cand?.candidato?.nome ?? "Candidato" });
    }

    // -------- LOGIN --------
    if (action === "login") {
      const cpf = normCpf(body.cpf);
      const senha = String(body.senha || "");
      if (!validCpf(cpf) || !senha) return json({ error: "CPF e senha são obrigatórios." }, 400);
      const loginError = () => json({ error: "CPF ou senha inválidos." });

      const { data: cred } = await sb.from("portal_credenciais").select("*").eq("cpf", cpf).maybeSingle();
      if (!cred || !cred.senha_hash) {
        await log(cpf, null, "login", false, { motivo: "sem_cadastro" }, req);
        return loginError();
      }
      if (cred.bloqueado_ate && new Date(cred.bloqueado_ate) > new Date()) {
        return json({ error: "Conta temporariamente bloqueada. Tente novamente mais tarde." });
      }
      const ok = bcrypt.compareSync(senha, cred.senha_hash);
      if (!ok) {
        const tent = (cred.tentativas_falhas ?? 0) + 1;
        const bloq = tent >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
        await sb.from("portal_credenciais").update({ tentativas_falhas: tent, bloqueado_ate: bloq }).eq("id", cred.id);
        await log(cpf, cred.id, "login", false, { motivo: "senha_incorreta", tentativas: tent }, req);
        return loginError();
      }
      if (cred.tipo_acesso === "funcionario" && (await funcionarioBloqueado(cred.funcionario_id))) {
        await log(cpf, cred.id, "login", false, { motivo: "funcionario_inativo" }, req);
        return json({ error: "Funcionário inativo. Acesso ao portal bloqueado." }, 403);
      }
      await sb.from("portal_credenciais").update({ tentativas_falhas: 0, bloqueado_ate: null, ultimo_login: new Date().toISOString() }).eq("id", cred.id);
      await log(cpf, cred.id, "login", true, null, req);

      // Nome de exibição
      let nome = "Usuário";
      if (cred.tipo_acesso === "funcionario" && cred.funcionario_id) {
        const { data: f } = await sb.from("funcionarios").select("nome").eq("id", cred.funcionario_id).maybeSingle();
        nome = f?.nome ?? nome;
      } else if (cred.processo_seletivo_id) {
        const cand = await findCandidato(cpf);
        nome = cand?.candidato?.nome ?? nome;
      }
      const token = await sign({ sub: cred.id, cpf, tipo: cred.tipo_acesso });
      return json({ token, tipo: cred.tipo_acesso, nome });
    }

    // -------- RESET (esqueci senha - reset direto por CPF+DataNasc para v1) --------
    // Redefinição só com CPF + data de nascimento foi desativada: esses dados não são
    // segredo. A senha do portal passa a ser redefinida pelo RH.
    if (action === "reset-request") {
      return json({ error: "Para redefinir sua senha, procure o RH da Lasant." }, 403);
    }

    // -------- Ações administrativas (SGM app, sem token de portal) --------
    if (action === "admin-cand-validacao") {
      const cpf = normCpf(body.cpf);
      if (!validCpf(cpf)) return json({ error: "CPF inválido." }, 400);
      const [{ data: ficha }, { data: documentos }, { data: termos }, cand] = await Promise.all([
        sb.from("portal_ficha_admissao").select("*").eq("cpf", cpf).maybeSingle(),
        sb.from("portal_documentos_candidato").select("*").eq("cpf", cpf).order("enviado_em", { ascending: false }),
        sb.from("portal_termos_assinados").select("*").eq("cpf", cpf).order("assinado_em", { ascending: false }),
        findCandidato(cpf),
      ]);
      return json({ ficha, documentos: documentos ?? [], termos: termos ?? [], candidato: cand?.candidato ?? null });
    }
    if (action === "admin-cand-doc-url") {
      const id = String(body.id || "");
      const { data: d } = await sb.from("portal_documentos_candidato").select("storage_path,nome_arquivo").eq("id", id).maybeSingle();
      if (!d) return json({ error: "Documento não encontrado." }, 404);
      const arquivo = await arquivoEmBase64(sb, "portal-candidato-docs", d.storage_path);
      if (!arquivo) return json({ error: "Documento não disponível." }, 404);
      return json({ base64: arquivo.base64, nome: d.nome_arquivo });
    }
    if (action === "admin-cand-doc-status") {
      const id = String(body.id || "");
      const status = String(body.status || "");
      if (!["pendente", "aprovado", "reprovado"].includes(status)) return json({ error: "Status inválido." }, 400);
      const { data: documento } = await sb.from("portal_documentos_candidato").select("cpf,status").eq("id", id).maybeSingle();
      const { error } = await sb.from("portal_documentos_candidato").update({
        status, observacao: body.observacao ?? null, revisado_em: new Date().toISOString(),
      }).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      if (documento && documento.status !== status) avisarRecrutamento(documento.cpf, `Documento ${status}`);
      return json({ ok: true });
    }
    if (action === "admin-cand-ficha-status") {
      const cpf = normCpf(body.cpf);
      const status = String(body.status || "");
      if (!validCpf(cpf) || !["rascunho", "enviada", "em_analise", "aprovada", "reprovada"].includes(status))
        return json({ error: "Parâmetros inválidos." }, 400);
      const { error } = await sb.from("portal_ficha_admissao").update({
        status, observacoes_rh: body.observacoes_rh ?? null, revisado_em: new Date().toISOString(),
      }).eq("cpf", cpf);
      if (error) return json({ error: error.message }, 500);
      avisarRecrutamento(cpf, `Ficha de admissão: ${status}`);
      return json({ ok: true });
    }

    // Promove credencial de candidato para funcionário quando RH finaliza contratação.
    // Reaproveita CPF/senha; portal passa a rotear para /portal/funcionario no próximo login.
    // RH redefine a senha do portal do funcionário (substitui o "esqueci a senha").
    if (action === "admin-portal-redefinir-senha") {
      const acesso = await exigirAcesso(req, (c) => pode(c, "funcionarios.editar"));
      if (!acesso.ok) return acesso.resposta;
      const funcId = String(body.funcionario_id || "");
      const novaSenha = String(body.novaSenha || "");
      if (!funcId || novaSenha.length < 8) return json({ error: "Informe uma senha com pelo menos 8 caracteres." }, 400);
      if (await senhaVazada(novaSenha)) return json({ error: MSG_SENHA_VAZADA }, 400);
      const { data: cred } = await sb.from("portal_credenciais").select("id, cpf").eq("funcionario_id", funcId).maybeSingle();
      if (!cred) return json({ error: "Este funcionário ainda não fez o primeiro acesso ao portal." }, 404);
      const hash = bcrypt.hashSync(novaSenha, bcrypt.genSaltSync(10));
      const { error } = await sb.from("portal_credenciais").update({
        senha_hash: hash, tentativas_falhas: 0, bloqueado_ate: null,
      }).eq("id", cred.id);
      if (error) return json({ error: "Não foi possível salvar a nova senha." }, 500);
      await log(cred.cpf, cred.id, "reset-rh", true, null, req);
      return json({ ok: true });
    }

    if (action === "admin-promover-funcionario") {
      const cpf = normCpf(body.cpf);
      const funcId = String(body.funcionario_id || "");
      if (!validCpf(cpf) || !funcId) return json({ error: "Parâmetros inválidos." }, 400);
      const { data: cred } = await sb.from("portal_credenciais").select("id, tipo_acesso").eq("cpf", cpf).maybeSingle();
      if (cred) {
        await sb.from("portal_credenciais").update({
          tipo_acesso: "funcionario",
          funcionario_id: funcId,
        }).eq("id", cred.id);
      }
      // Copia documentos aprovados pelo RH para os anexos da ficha do funcionário
      let docsCopiados = 0;
      try {
        const { data: docs } = await sb.from("portal_documentos_candidato")
          .select("id,tipo_documento,nome_arquivo,storage_path,tamanho_bytes,enviado_em")
          .eq("cpf", cpf).eq("status", "aprovado");
        if (docs && docs.length) {
          const { data: f } = await sb.from("funcionarios").select("anexos_documentos").eq("id", funcId).maybeSingle();
          const atuais: any[] = Array.isArray(f?.anexos_documentos) ? f!.anexos_documentos as any[] : [];
          const novos: any[] = [];
          for (const d of docs) {
            if (atuais.some((a) => a?.origemPortalId === d.id)) continue;
            const { data: blob } = await sb.storage.from("portal-candidato-docs").download(d.storage_path);
            if (!blob) continue;
            const nomeSafe = String(d.nome_arquivo || "documento").replace(/[^\w.\-]/g, "_");
            const path = `${funcId}/portal_${Date.now()}_${nomeSafe}`;
            const { error: upErr } = await sb.storage.from("funcionarios-anexos").upload(path, blob, { upsert: true });
            if (upErr) continue;
            novos.push({
              id: crypto.randomUUID(), nome: d.nome_arquivo || nomeSafe, path,
              tamanho: d.tamanho_bytes || blob.size,
              data: (d.enviado_em || new Date().toISOString()).slice(0, 10),
              descricao: `${d.tipo_documento || "Documento"} (Portal do Candidato)`,
              origemPortalId: d.id,
            });
          }
          if (novos.length) {
            await sb.from("funcionarios").update({ anexos_documentos: [...atuais, ...novos] }).eq("id", funcId);
            docsCopiados = novos.length;
          }
        }
      } catch (e) {
        console.warn("Falha ao copiar documentos do portal:", e);
      }
      return json({ ok: true, promovido: !!cred, docsCopiados });
    }

    // ---- RH: gestão das solicitações enviadas pelos colaboradores ----
    if (action === "admin-solicitacoes-list") {
      let q = sb.from("portal_solicitacoes_rh").select("*").order("created_at", { ascending: false }).limit(500);
      if (body.status) q = q.eq("status", String(body.status));
      if (body.tipo) q = q.eq("tipo", String(body.tipo));
      const { data, error } = await q;
      if (error) return json({ error: error.message }, 500);
      const ids = [...new Set((data ?? []).map((s: any) => s.funcionario_id).filter(Boolean))];
      let nomes: Record<string, any> = {};
      if (ids.length) {
        const { data: fs } = await sb.from("funcionarios").select("id,nome,cargo_id,cliente_id").in("id", ids);
        nomes = Object.fromEntries((fs ?? []).map((f: any) => [f.id, f]));
      }
      return json({
        solicitacoes: (data ?? []).map((s: any) => ({
          ...s,
          funcionario_nome: nomes[s.funcionario_id]?.nome ?? null,
          cliente_id: nomes[s.funcionario_id]?.cliente_id ?? null,
        })),
      });
    }
    if (action === "admin-solicitacao-responder") {
      const id = String(body.id || "");
      const status = String(body.status || "");
      if (!id || !["aberta", "em_analise", "concluida", "rejeitada"].includes(status))
        return json({ error: "Parâmetros inválidos." }, 400);
      const { error } = await sb.from("portal_solicitacoes_rh").update({
        status,
        resposta_rh: body.resposta_rh ?? null,
        respondido_em: new Date().toISOString(),
        respondido_por: body.respondido_por ?? null,
      }).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    if (action === "admin-solicitacao-anexo-url") {
      const id = String(body.id || "");
      const { data: s } = await sb.from("portal_solicitacoes_rh").select("anexo_path,anexo_nome").eq("id", id).maybeSingle();
      if (!s?.anexo_path) return json({ error: "Anexo não disponível." }, 404);
      const arquivo = await arquivoEmBase64(sb, "funcionarios-anexos", s.anexo_path);
      if (!arquivo) return json({ error: "Anexo não disponível." }, 404);
      return json({ base64: arquivo.base64, nome: s.anexo_nome });
    }

    const cred = await requireAuth(req);
    if (!cred) return json({ error: "Sessão inválida ou expirada." }, 401);

    // Info do usuário logado
    if (action === "me") {
      if (cred.tipo_acesso === "funcionario") {
        const { data: f } = await sb.from("funcionarios").select("id, nome, email, cpf, cargo_id, data_admissao").eq("id", cred.funcionario_id).maybeSingle();
        return json({ tipo: "funcionario", cred, funcionario: f });
      }
      const cand = await findCandidato(cred.cpf);
      return json({ tipo: "candidato", cred, candidato: cand?.candidato ?? null, processo_seletivo_id: cand?.processo_seletivo_id });
    }

    if (action === "change-password") {
      const atual = String(body.senhaAtual || "");
      const nova = String(body.novaSenha || "");
      if (nova.length < 8) return json({ error: "Nova senha deve ter no mínimo 8 caracteres." }, 400);
      if (await senhaVazada(nova)) return json({ error: MSG_SENHA_VAZADA }, 400);
      if (!bcrypt.compareSync(atual, cred.senha_hash)) return json({ error: "Senha atual incorreta." }, 401);
      const hash = bcrypt.hashSync(nova, bcrypt.genSaltSync(10));
      await sb.from("portal_credenciais").update({ senha_hash: hash }).eq("id", cred.id);
      await log(cred.cpf, cred.id, "change-password", true, null, req);
      return json({ ok: true });
    }

    // ---- FUNCIONÁRIO ----
    if (action === "list-holerites") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("portal_holerites")
        .select("id, tipo, competencia_mes, competencia_ano, descricao, disponibilizado_em, visualizado_em, assinado_em, assinatura_hash")
        .eq("funcionario_id", cred.funcionario_id)
        .order("competencia_ano", { ascending: false }).order("competencia_mes", { ascending: false });
      return json({ holerites: data ?? [] });
    }
    if (action === "assinar-holerite") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const senha = String(body.senha || "");
      const aceite = body.aceite === true;
      if (!id) return json({ error: "Holerite não informado." }, 400);
      if (!aceite) return json({ error: "É necessário aceitar a declaração para assinar." }, 400);
      if (!bcrypt.compareSync(senha, cred.senha_hash)) {
        await log(cred.cpf, cred.id, "assinar-holerite", false, { id }, req);
        return json({ error: "Senha incorreta." }, 401);
      }
      const { data: h } = await sb.from("portal_holerites")
        .select("id, assinado_em").eq("id", id).eq("funcionario_id", cred.funcionario_id).maybeSingle();
      if (!h) return json({ error: "Não encontrado." }, 404);
      if (h.assinado_em) return json({ error: "Holerite já assinado." }, 400);
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
      const dispositivo = req.headers.get("user-agent") || "";
      const assinadoEm = new Date().toISOString();
      const buf = new TextEncoder().encode(`${id}|${cred.cpf}|${cred.funcionario_id}|${assinadoEm}|${ip}|${dispositivo}`);
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      const { error: upErr } = await sb.from("portal_holerites").update({
        assinado_em: assinadoEm,
        assinatura_imagem: null,
        assinatura_ip: ip,
        assinatura_dispositivo: dispositivo.slice(0, 300),
        assinatura_hash: hash,
      }).eq("id", id).eq("funcionario_id", cred.funcionario_id);
      if (upErr) return json({ error: upErr.message }, 500);
      await log(cred.cpf, cred.id, "assinar-holerite", true, { id, hash }, req);
      return json({ ok: true, assinado_em: assinadoEm, hash });
    }

    if (action === "assinar-certificado") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const senha = String(body.senha || "");
      const aceite = body.aceite === true;
      if (!id) return json({ error: "Treinamento não informado." }, 400);
      if (!aceite) return json({ error: "É necessário aceitar a declaração para assinar." }, 400);
      if (!bcrypt.compareSync(senha, cred.senha_hash)) {
        await log(cred.cpf, cred.id, "assinar-certificado", false, { id }, req);
        return json({ error: "Senha incorreta." }, 401);
      }
      const { data: t } = await sb.from("portal_treinamentos")
        .select("id, titulo, status, concluido_em, assinado_em, instr_assinado_em, coord_assinado_em").eq("id", id).eq("cpf", cred.cpf).maybeSingle();
      if (!t) return json({ error: "Treinamento não encontrado." }, 404);
      if (!t.instr_assinado_em || !t.coord_assinado_em) return json({ error: "Certificado ainda aguarda as assinaturas do Instrutor e da Coordenação." }, 400);
      if (t.status !== "concluido") return json({ error: "Treinamento ainda não concluído." }, 400);
      if (t.assinado_em) return json({ error: "Certificado já validado." }, 400);
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
      const dispositivo = req.headers.get("user-agent") || "";
      const assinadoEm = new Date().toISOString();
      const buf = new TextEncoder().encode(
        `${id}|${t.titulo}|${t.concluido_em ?? ""}|${cred.cpf}|${cred.funcionario_id ?? ""}|${assinadoEm}|${ip}|${dispositivo}`,
      );
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      const { error: upErr } = await sb.from("portal_treinamentos").update({
        assinado_em: assinadoEm,
        assinatura_ip: ip,
        assinatura_dispositivo: dispositivo.slice(0, 300),
        assinatura_hash: hash,
      }).eq("id", id).eq("cpf", cred.cpf);
      if (upErr) return json({ error: upErr.message }, 500);
      await log(cred.cpf, cred.id, "assinar-certificado", true, { id, hash }, req);
      return json({ ok: true, assinado_em: assinadoEm, hash });
    }



    if (action === "download-holerite") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const { data: h } = await sb.from("portal_holerites").select("*").eq("id", id).eq("funcionario_id", cred.funcionario_id).maybeSingle();
      if (!h) return json({ error: "Não encontrado." }, 404);
      const arquivo = await arquivoEmBase64(sb, "portal-holerites", h.arquivo_path);
      if (!arquivo) return json({ error: "Holerite não disponível." }, 404);
      await sb.from("portal_holerites").update({ visualizado_em: new Date().toISOString() }).eq("id", id);
      await log(cred.cpf, cred.id, "download-holerite", true, { id }, req);
      return json({ base64: arquivo.base64 });
    }
    if (action === "func-documentos") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data: f } = await sb.from("funcionarios").select("*").eq("id", cred.funcionario_id).maybeSingle();
      const { data: exames } = await sb.from("exames_periodicos").select("*").eq("funcionario_id", cred.funcionario_id).order("data_exame", { ascending: false });
      return json({ funcionario: f, exames: exames ?? [] });
    }
    if (action === "func-epis") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data: f } = await sb.from("funcionarios").select("epis").eq("id", cred.funcionario_id).maybeSingle();
      const { data: recs } = await sb.from("epis_recebimentos")
        .select("id, status, confirmado_em, epis_ids, epis_snapshot, created_at")
        .eq("funcionario_id", cred.funcionario_id)
        .order("created_at", { ascending: false });
      return json({ epis: (f?.epis as any[]) ?? [], recebimentos: recs ?? [] });
    }


    // ---- CANDIDATO ----
    if (action === "cand-ficha-get") {
      if (cred.tipo_acesso !== "candidato") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("portal_ficha_admissao").select("*").eq("cpf", cred.cpf).maybeSingle();
      const cand = await findCandidato(cred.cpf);
      const c = cand?.candidato ?? {};
      const prefill = {
        nome: c?.nome ?? "",
        cpf: cred.cpf ?? "",
        dataNascimento: c?.dataNascimento ?? c?.data_nascimento ?? "",
      };
      return json({ ficha: data, prefill });
    }
    if (action === "cand-ficha-save") {
      if (cred.tipo_acesso !== "candidato") return json({ error: "Acesso negado." }, 403);
      const enviar = !!body.enviar;
      const payload = {
        cpf: cred.cpf,
        processo_seletivo_id: cred.processo_seletivo_id,
        candidato_ref: cred.candidato_ref,
        dados_pessoais: body.dados_pessoais ?? {},
        endereco: body.endereco ?? {},
        bancarios: body.bancarios ?? {},
        dependentes: body.dependentes ?? [],
        contatos_emergencia: body.contatos_emergencia ?? [],
        status: enviar ? "enviada" : "rascunho",
        enviado_em: enviar ? new Date().toISOString() : null,
      };
      const { data: existente } = await sb.from("portal_ficha_admissao").select("id").eq("cpf", cred.cpf).maybeSingle();
      if (existente) {
        const { error } = await sb.from("portal_ficha_admissao").update(payload).eq("id", existente.id);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { error } = await sb.from("portal_ficha_admissao").insert(payload);
        if (error) return json({ error: error.message }, 500);
      }
      if (enviar) avisarRecrutamento(cred.cpf, "Ficha de admissão enviada");
      await log(cred.cpf, cred.id, "ficha-save", true, { enviar }, req);
      return json({ ok: true });
    }
    if (action === "cand-doc-upload") {
      if (cred.tipo_acesso !== "candidato") return json({ error: "Acesso negado." }, 403);
      const tipo = String(body.tipo_documento || "");
      const nome = String(body.nome_arquivo || "arquivo");
      const b64 = String(body.arquivo_base64 || "");
      if (!tipo || !b64) return json({ error: "Documento inválido." }, 400);
      if (b64.length > ANEXO_MAX * 1.4) return json({ error: "Arquivo muito grande (máx. 10 MB)." }, 400);
      const bin = Uint8Array.from(atob(b64.split(",").pop() || b64), (c) => c.charCodeAt(0));
      const mimeDoc = tipoAnexo(bin);
      if (!mimeDoc) return json({ error: "Envie PDF ou imagem (JPG, PNG, WebP) de até 10 MB." }, 400);
      const sanitize = (s: string) =>
        s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
      const safeTipo = sanitize(tipo) || "doc";
      const safeNome = sanitize(nome) || "arquivo";
      const path = `${cred.cpf}/${safeTipo}/${Date.now()}-${safeNome}`;
      const { error: upErr } = await sb.storage.from("portal-candidato-docs").upload(path, bin, {
        contentType: mimeDoc, upsert: false,
      });
      if (upErr) return json({ error: upErr.message }, 500);
      const { error: erroDocumento } = await sb.from("portal_documentos_candidato").insert({
        cpf: cred.cpf, processo_seletivo_id: cred.processo_seletivo_id,
        tipo_documento: tipo, nome_arquivo: nome, storage_path: path, tamanho_bytes: bin.byteLength,
      });
      if (erroDocumento) return json({ error: erroDocumento.message }, 500);
      avisarRecrutamento(cred.cpf, `Envio parcial de documentos — ${tipo}`);
      return json({ ok: true, path, avisos: [] });
    }
    if (action === "cand-doc-concluir") {
      if (cred.tipo_acesso !== "candidato") return json({ error: "Acesso negado." }, 403);
      const { count, error } = await sb.from("portal_documentos_candidato")
        .select("id", { count: "exact", head: true }).eq("cpf", cred.cpf);
      if (error) return json({ error: "Não foi possível conferir os documentos enviados." }, 500);
      if (!count) return json({ error: "Envie ao menos um documento antes de concluir." }, 400);
      avisarRecrutamento(cred.cpf, `Envio de documentos concluído pelo candidato — ${count} documento(s)`);
      await log(cred.cpf, cred.id, "docs-concluir", true, { quantidade: count }, req);
      return json({ ok: true, avisos: [] });
    }
    if (action === "cand-doc-list") {
      if (cred.tipo_acesso !== "candidato") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("portal_documentos_candidato").select("*").eq("cpf", cred.cpf).order("enviado_em", { ascending: false });
      return json({ documentos: data ?? [] });
    }

    if (action === "termo-assinar") {
      const tipo = String(body.tipo_termo || "");
      const texto = String(body.texto_aceite || "");
      const versao = String(body.versao_termo || "1.0");
      if (!tipo || !texto) return json({ error: "Termo inválido." }, 400);
      const canonical = JSON.stringify({ cpf: cred.cpf, tipo, versao, texto, ts: new Date().toISOString() });
      const hash = await sha256Hex(canonical);
      await sb.from("portal_termos_assinados").insert({
        cpf: cred.cpf, tipo_acesso: cred.tipo_acesso,
        funcionario_id: cred.funcionario_id, processo_seletivo_id: cred.processo_seletivo_id,
        tipo_termo: tipo, versao_termo: versao, texto_aceite: texto, hash_sha256: hash,
        ip: getIp(req), user_agent: req.headers.get("user-agent"),
      });
      await log(cred.cpf, cred.id, "termo-assinar", true, { tipo, hash }, req);
      return json({ ok: true, hash });
    }
    if (action === "termos-list") {
      const { data } = await sb.from("portal_termos_assinados").select("id, tipo_termo, versao_termo, hash_sha256, assinado_em").eq("cpf", cred.cpf).order("assinado_em", { ascending: false });
      return json({ termos: data ?? [] });
    }

    if (action === "treinamentos-list") {
      const { data } = await sb.from("portal_treinamentos").select("*").eq("cpf", cred.cpf).order("created_at", { ascending: false });
      return json({ treinamentos: data ?? [] });
    }
    if (action === "treinamento-concluir") {
      const id = String(body.id || "");
      if (!id) {
        // criar novo
        await sb.from("portal_treinamentos").insert({
          cpf: cred.cpf, processo_seletivo_id: cred.processo_seletivo_id,
          tipo: String(body.tipo || "integracao"),
          titulo: String(body.titulo || "Treinamento"),
          nota: body.nota ?? null,
          concluido_em: new Date().toISOString(), status: "concluido",
        });
      } else {
        await sb.from("portal_treinamentos").update({
          concluido_em: new Date().toISOString(), status: "concluido", nota: body.nota ?? null,
        }).eq("id", id).eq("cpf", cred.cpf);
      }
      return json({ ok: true });
    }

    // ---- CERTIFICADOS (funcionário): o dono é sempre o funcionário da credencial conferida ----
    if (action === "func-certificados-list") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("funcionarios_certificados")
        .select("id, titulo, instituicao, carga_horaria, data_conclusao, arquivo_nome, enviado_por, created_at")
        .eq("funcionario_id", cred.funcionario_id).order("created_at", { ascending: false });
      return json({ certificados: data ?? [] });
    }
    if (action === "func-certificado-enviar") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const titulo = String(body.titulo || "").trim().slice(0, 200);
      const b64 = String(body.arquivo_base64 || "");
      if (b64.length > TAMANHO_MAXIMO_CERTIFICADO * 1.4) return json({ error: "O certificado deve ter no máximo 5 MB." }, 400);
      let bin: Uint8Array;
      try { bin = Uint8Array.from(atob(b64.split(",").pop() || ""), (c) => c.charCodeAt(0)); }
      catch { return json({ error: "Arquivo inválido." }, 400); }
      // O tipo vem do conteúdo do arquivo, nunca do que o navegador informa.
      const tipo = bin.length ? tipoAnexo(bin) : null;
      const erro = erroEnvioCertificado({ titulo, arquivo: bin.length ? { tamanho: bin.length, tipo: tipo ?? "" } : null });
      if (erro || !tipo) return json({ error: erro || "Arquivo inválido." }, 400);
      const data = String(body.data_conclusao || "");
      const dataConclusao = /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null;
      const nome = String(body.nome_arquivo || "certificado").slice(0, 150);
      const seguro = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_") || "certificado";
      const path = `${cred.funcionario_id}/${crypto.randomUUID()}-${seguro}`;
      const { error: upErr } = await sb.storage.from(BUCKET_CERTIFICADOS).upload(path, bin, { contentType: tipo, upsert: false });
      if (upErr) return json({ error: "Não foi possível guardar o arquivo." }, 500);
      const { error } = await sb.from("funcionarios_certificados").insert({
        funcionario_id: cred.funcionario_id, titulo,
        instituicao: String(body.instituicao || "").trim().slice(0, 200) || null,
        carga_horaria: String(body.carga_horaria || "").trim().slice(0, 40) || null,
        data_conclusao: dataConclusao,
        arquivo_path: path, arquivo_nome: nome, arquivo_tipo: tipo, enviado_por: "funcionario",
      });
      if (error) {
        await sb.storage.from(BUCKET_CERTIFICADOS).remove([path]);
        return json({ error: "Não foi possível salvar o certificado." }, 500);
      }
      await log(cred.cpf, cred.id, "certificado-enviado", true, { titulo }, req);
      return json({ ok: true });
    }
    // Certificado enviado não é mais excluído pelo funcionário: só a gestão exclui, pelo SGM.
    if (action === "func-certificado-excluir") {
      return json({ error: MSG_EXCLUSAO_SO_GESTAO }, 403);
    }
    if (action === "func-certificado-arquivo") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data: c } = await sb.from("funcionarios_certificados").select("id, funcionario_id, arquivo_path, arquivo_nome, titulo")
        .eq("id", String(body.id || "")).maybeSingle();
      if (!c || c.funcionario_id !== cred.funcionario_id) return json({ error: "Certificado não encontrado." }, 404);
      const arquivo = await arquivoEmBase64(sb, BUCKET_CERTIFICADOS, c.arquivo_path);
      if (!arquivo) return json({ error: "Arquivo não disponível." }, 404);
      return json({ base64: arquivo.base64, nome: c.arquivo_nome });
    }

    // ---- RECADASTRAMENTO (funcionário): envio liberado só com a campanha aberta, no prazo e antes de concluir ----
    if (action.startsWith("func-recad-")) {
      if (cred.tipo_acesso !== "funcionario" || !cred.funcionario_id) return json({ error: "Acesso negado." }, 403);
      const funcionarioId = cred.funcionario_id as string;
      const { data: campanha } = await sb.from("funcionarios_recadastramento")
        .select("id, titulo, prazo, status").order("aberta_em", { ascending: false }).limit(1).maybeSingle();
      const [{ data: envio }, { data: documentos }] = campanha ? await Promise.all([
        sb.from("funcionarios_recadastramento_envios").select("id, status, concluido_em")
          .eq("campanha_id", campanha.id).eq("funcionario_id", funcionarioId).maybeSingle(),
        sb.from("funcionarios_recadastramento_documentos")
          .select("id, tipo_documento, arquivo_nome, arquivo_path, status, observacao, created_at")
          .eq("campanha_id", campanha.id).eq("funcionario_id", funcionarioId).order("created_at", { ascending: false }),
      ]) : [{ data: null }, { data: [] }];
      const docs = (documentos ?? []) as any[];
      const bloqueio = motivoBloqueioEnvio(campanha, envio?.status ?? null, hojeBrasil());

      if (action === "func-recad-status") {
        return json({
          campanha, envio: envio ?? null, bloqueio,
          documentos: docs.map(({ arquivo_path: _p, ...d }) => d),
        });
      }
      if (action === "func-recad-arquivo") {
        const d = docs.find((x) => x.id === String(body.id || ""));
        if (!d) return json({ error: "Documento não encontrado." }, 404);
        const arquivo = await arquivoEmBase64(sb, BUCKET_RECADASTRAMENTO, d.arquivo_path);
        if (!arquivo) return json({ error: "Arquivo não disponível." }, 404);
        return json({ base64: arquivo.base64, nome: d.arquivo_nome });
      }
      if (bloqueio || !campanha) return json({ error: bloqueio || "Não há recadastramento aberto no momento." }, 403);

      if (action === "func-recad-enviar") {
        const tipoDoc = String(body.tipo_documento || "").trim().slice(0, 120);
        const b64 = String(body.arquivo_base64 || "");
        if (!tipoDoc) return json({ error: "Informe o tipo do documento." }, 400);
        if (b64.length > TAMANHO_MAXIMO_RECADASTRAMENTO * 1.4) return json({ error: "Arquivo muito grande (máx. 10 MB)." }, 400);
        let bin: Uint8Array;
        try { bin = Uint8Array.from(atob(b64.split(",").pop() || ""), (c) => c.charCodeAt(0)); }
        catch { return json({ error: "Arquivo inválido." }, 400); }
        // O tipo vem do conteúdo do arquivo, nunca do que o navegador informa.
        const mime = tipoAnexo(bin);
        if (!mime) return json({ error: "Envie PDF ou imagem (JPG, PNG, WebP) de até 10 MB." }, 400);
        const nome = String(body.nome_arquivo || "documento").slice(0, 150);
        const seguro = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_") || "documento";
        const path = `${funcionarioId}/${campanha.id}/${crypto.randomUUID()}-${seguro}`;
        const { error: upErr } = await sb.storage.from(BUCKET_RECADASTRAMENTO).upload(path, bin, { contentType: mime, upsert: false });
        if (upErr) return json({ error: "Não foi possível guardar o arquivo." }, 500);
        const desfazer = async () => { await sb.storage.from(BUCKET_RECADASTRAMENTO).remove([path]); };
        if (!envio) {
          const { error: erroEnvio } = await sb.from("funcionarios_recadastramento_envios")
            .upsert({ campanha_id: campanha.id, funcionario_id: funcionarioId }, { onConflict: "campanha_id,funcionario_id", ignoreDuplicates: true });
          if (erroEnvio) { await desfazer(); return json({ error: "Não foi possível registrar o envio." }, 500); }
        }
        const { error } = await sb.from("funcionarios_recadastramento_documentos").insert({
          campanha_id: campanha.id, funcionario_id: funcionarioId, tipo_documento: tipoDoc,
          arquivo_path: path, arquivo_nome: nome, arquivo_tipo: mime,
        });
        if (error) { await desfazer(); return json({ error: "Não foi possível salvar o documento." }, 500); }
        await log(cred.cpf, cred.id, "recadastramento-documento", true, { tipo: tipoDoc }, req);
        return json({ ok: true });
      }
      if (action === "func-recad-excluir") {
        const d = docs.find((x) => x.id === String(body.id || ""));
        if (!d) return json({ error: "Documento não encontrado." }, 404);
        if (d.status !== "pendente") return json({ error: "Documento já conferido pelo RH não pode ser excluído." }, 403);
        const { error } = await sb.from("funcionarios_recadastramento_documentos").delete().eq("id", d.id).eq("funcionario_id", funcionarioId);
        if (error) return json({ error: "Não foi possível excluir o documento." }, 500);
        await sb.storage.from(BUCKET_RECADASTRAMENTO).remove([d.arquivo_path]);
        return json({ ok: true });
      }
      if (action === "func-recad-concluir") {
        const erro = erroConclusaoRecadastramento(docs);
        if (erro || !envio) return json({ error: erro || "Envie ao menos um documento antes de concluir." }, 400);
        const { error } = await sb.from("funcionarios_recadastramento_envios")
          .update({ status: "concluido", concluido_em: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", envio.id);
        if (error) return json({ error: "Não foi possível concluir o envio." }, 500);
        await log(cred.cpf, cred.id, "recadastramento-concluido", true, { documentos: docs.length }, req);
        return json({ ok: true });
      }
      return json({ error: "Ação inválida." }, 400);
    }

    // ---- FÉRIAS (funcionário) ----
    if (action === "func-ferias-list") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("ferias")
        .select("id, periodo_aquisitivo_inicio, periodo_aquisitivo_fim, data_limite_concessao, dias_direito, data_inicio_gozo, data_fim_gozo, dias_gozados, dias_abonados, status, observacoes")
        .eq("funcionario_id", cred.funcionario_id)
        .order("periodo_aquisitivo_fim", { ascending: false });
      return json({ ferias: data ?? [] });
    }
    if (action === "func-ferias-solicitar") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const inicio = String(body.data_inicio_gozo || "");
      const fim = String(body.data_fim_gozo || "");
      const abonados = Number(body.dias_abonados || 0);
      const obs = String(body.observacoes || "");
      if (!inicio || !fim) return json({ error: "Informe data de início e fim." }, 400);
      const dias = Math.max(1, Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 86400000) + 1);
      const patch: any = {
        data_inicio_gozo: inicio, data_fim_gozo: fim,
        dias_gozados: dias, dias_abonados: abonados,
        status: "solicitada",
        observacoes: obs || null,
      };
      if (id) {
        const { error } = await sb.from("ferias").update(patch).eq("id", id).eq("funcionario_id", cred.funcionario_id);
        if (error) return json({ error: error.message }, 500);
      } else {
        // Cria pedido avulso caso RH não tenha aberto o período ainda
        const { data: f } = await sb.from("funcionarios").select("nome").eq("id", cred.funcionario_id).maybeSingle();
        const today = new Date();
        const oneYearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()).toISOString().slice(0,10);
        const { error } = await sb.from("ferias").insert({
          funcionario_id: cred.funcionario_id,
          funcionario_nome: f?.nome ?? null,
          periodo_aquisitivo_inicio: oneYearAgo,
          periodo_aquisitivo_fim: today.toISOString().slice(0,10),
          data_limite_concessao: new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().slice(0,10),
          dias_direito: 30,
          ...patch,
        });
        if (error) return json({ error: error.message }, 500);
      }
      await log(cred.cpf, cred.id, "ferias-solicitar", true, { id, inicio, fim, dias }, req);
      return json({ ok: true });
    }

    // ---- SOLICITAÇÕES RH ----
    if (action === "func-solicitacoes-list") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data } = await sb.from("portal_solicitacoes_rh")
        .select("*").eq("funcionario_id", cred.funcionario_id).order("created_at", { ascending: false });
      return json({ solicitacoes: data ?? [] });
    }
    if (action === "func-solicitacoes-criar") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const tipo = String(body.tipo || "");
      const assunto = String(body.assunto || "").trim();
      const descricao = String(body.descricao || "").trim();
      if (!tipo || !assunto) return json({ error: "Tipo e assunto são obrigatórios." }, 400);

      let anexo_path: string | null = null;
      let anexo_nome: string | null = null;
      const b64 = String(body.arquivo_base64 || "");
      if (b64) {
        if (b64.length > ANEXO_MAX * 1.4) return json({ error: "Arquivo muito grande (máx. 10 MB)." }, 400);
        const bin = Uint8Array.from(atob(b64.split(",").pop() || b64), (c) => c.charCodeAt(0));
        const mimeAnexo = tipoAnexo(bin);
        if (!mimeAnexo) return json({ error: "Envie PDF ou imagem (JPG, PNG, WebP) de até 10 MB." }, 400);
        const sanitize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");
        anexo_nome = String(body.nome_arquivo || "anexo");
        const safe = sanitize(anexo_nome) || "arquivo";
        anexo_path = `${cred.funcionario_id}/${Date.now()}-${safe}`;
        const { error: upErr } = await sb.storage.from("funcionarios-anexos").upload(anexo_path, bin, {
          contentType: mimeAnexo, upsert: false,
        });
        if (upErr) return json({ error: upErr.message }, 500);
      }
      const { error } = await sb.from("portal_solicitacoes_rh").insert({
        funcionario_id: cred.funcionario_id, cpf: cred.cpf,
        tipo, assunto, descricao: descricao || null,
        anexo_path, anexo_nome, status: "aberta",
      });
      if (error) return json({ error: error.message }, 500);
      await log(cred.cpf, cred.id, "solicitacao-rh", true, { tipo, assunto }, req);
      return json({ ok: true });
    }
    if (action === "func-solicitacao-anexo-url") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const { data: s } = await sb.from("portal_solicitacoes_rh").select("anexo_path,anexo_nome,funcionario_id")
        .eq("id", id).maybeSingle();
      if (!s || s.funcionario_id !== cred.funcionario_id || !s.anexo_path) return json({ error: "Anexo não disponível." }, 404);
      const arquivo = await arquivoEmBase64(sb, "funcionarios-anexos", s.anexo_path);
      if (!arquivo) return json({ error: "Anexo não disponível." }, 404);
      return json({ base64: arquivo.base64, nome: s.anexo_nome });
    }

    // ---- CAMPANHA: identity comes exclusively from the verified portal credential ----
    if (action === "func-campanha-list") {
      if (cred.tipo_acesso !== "funcionario" || !cred.funcionario_id) return json({ error: "Acesso negado." }, 403);
      const { listarCartoesPortal } = await import("@/lib/cestaPortal.server");
      const cartoes = await listarCartoesPortal(sb, cred.funcionario_id);
      return json({ cartoes });
    }

    // ---- AVISOS ----
    if (action === "func-avisos-list") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data: f } = await sb.from("funcionarios").select("email,nome").eq("id", cred.funcionario_id).maybeSingle();
      const email = (f?.email || "").toLowerCase();
      const { data: avisos } = await sb.from("comunicacao_avisos")
        .select("id,titulo,conteudo,prioridade,criado_por,destinatarios_emails,created_at,ativo")
        .eq("ativo", true).order("created_at", { ascending: false }).limit(100);
      const filtered = (avisos ?? []).filter((a: any) => {
        const dest = Array.isArray(a.destinatarios_emails) ? a.destinatarios_emails.map((e: any) => String(e).toLowerCase()) : [];
        return dest.length === 0 || dest.includes(email);
      });
      const ids = filtered.map((a: any) => a.id);
      let leituras: any[] = [];
      if (ids.length && email) {
        const { data: lr } = await sb.from("comunicacao_avisos_leitura").select("aviso_id,lido_em")
          .in("aviso_id", ids).eq("usuario_email", email);
        leituras = lr ?? [];
      }
      const lidos = new Map(leituras.map((l: any) => [l.aviso_id, l.lido_em]));
      return json({
        avisos: filtered.map((a: any) => ({ ...a, lido_em: lidos.get(a.id) || null })),
        me: { nome: f?.nome, email },
      });
    }
    if (action === "func-aviso-marcar-lida") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const { data: f } = await sb.from("funcionarios").select("email,nome").eq("id", cred.funcionario_id).maybeSingle();
      if (!f?.email) return json({ ok: true });
      const { data: existente } = await sb.from("comunicacao_avisos_leitura")
        .select("id").eq("aviso_id", id).eq("usuario_email", f.email.toLowerCase()).maybeSingle();
      if (!existente) {
        await sb.from("comunicacao_avisos_leitura").insert({
          aviso_id: id, usuario_nome: f.nome, usuario_email: f.email.toLowerCase(),
          lido_em: new Date().toISOString(),
        });
      }
      return json({ ok: true });
    }

    // ---- Termos de responsabilidade de ferramentas ----
    if (action === "func-termos-ferramentas") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const { data: vincs, error: vErr } = await sb.from("ferramentas_vinculos")
        .select("id, ferramenta_id, ferramenta_descricao, ferramentas_ids, ferramentas_descricoes, data_vinculo, data_devolucao, status, assinado_em, assinatura_hash, assinatura_ip, entrega_assinado_em, entrega_nome, entrega_cargo, entrega_hash, created_at")
        .eq("funcionario_id", String(cred.funcionario_id))
        .order("created_at", { ascending: false });
      if (vErr) return json({ error: "Não foi possível carregar os termos." }, 500);
      const lista = (vincs ?? []) as any[];
      const ids = Array.from(new Set(lista.flatMap((v) => idsFerramentasDoVinculo(v))));
      const [{ data: fers }, { data: f }, { data: emp }] = await Promise.all([
        ids.length
          ? sb.from("ferramentas").select("id, codigo, descricao, marca, modelo, numero_serie, patrimonio, estado_conservacao, valor_aquisicao").in("id", ids)
          : Promise.resolve({ data: [] as any[] }),
        sb.from("funcionarios").select("nome, cpf, cargo_id, cliente_id").eq("id", cred.funcionario_id).maybeSingle(),
        sb.from("empresa").select("razao_social, cnpj, logradouro, numero, bairro, cidade, uf").limit(1).maybeSingle(),
      ]);
      const [{ data: cargo }, { data: cliente }] = await Promise.all([
        f?.cargo_id ? sb.from("cargos").select("nome").eq("id", f.cargo_id).maybeSingle() : Promise.resolve({ data: null as any }),
        f?.cliente_id ? sb.from("clientes").select("nome").eq("id", f.cliente_id).maybeSingle() : Promise.resolve({ data: null as any }),
      ]);
      const porId = new Map(((fers ?? []) as any[]).map((x) => [String(x.id), x]));
      return json({
        empresa: {
          razaoSocial: emp?.razao_social ?? "", cnpj: emp?.cnpj ?? "", logradouro: emp?.logradouro ?? "", numero: emp?.numero ?? "",
          bairro: emp?.bairro ?? "", cidade: emp?.cidade ?? "", uf: emp?.uf ?? "",
        },
        funcionario: { nome: f?.nome ?? cred.nome ?? "", cpf: f?.cpf ?? cred.cpf, cargo: cargo?.nome ?? "", setor: cliente?.nome ?? "" },
        termos: lista.map((v) => {
          const descricoes: string[] = Array.isArray(v.ferramentas_descricoes) && v.ferramentas_descricoes.length
            ? v.ferramentas_descricoes.map(String)
            : (v.ferramenta_descricao ? [String(v.ferramenta_descricao)] : []);
          return {
            id: v.id,
            data_vinculo: v.data_vinculo ?? "",
            data_devolucao: v.data_devolucao ?? "",
            status: v.status ?? "Ativo",
            assinado_em: v.assinado_em,
            assinatura_hash: v.assinatura_hash,
            assinatura_ip: v.assinatura_ip,
            entrega_assinado_em: v.entrega_assinado_em ?? null,
            entrega_nome: v.entrega_nome ?? null,
            entrega_cargo: v.entrega_cargo ?? null,
            entrega_hash: v.entrega_hash ?? null,
            descricoes,
            ferramentas: idsFerramentasDoVinculo(v).map((id) => porId.get(id)).filter(Boolean).map((x: any) => ({
              codigo: x.codigo ?? "", descricao: x.descricao ?? "", marca: x.marca ?? "", modelo: x.modelo ?? "",
              numeroSerie: x.numero_serie ?? "", patrimonio: x.patrimonio ?? "",
              estadoConservacao: x.estado_conservacao ?? "", valorAquisicao: Number(x.valor_aquisicao) || 0,
            })),
          };
        }),
      });
    }
    if (action === "assinar-termo-ferramenta") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const id = String(body.id || "");
      const senha = String(body.senha || "");
      if (!id) return json({ error: "Termo não informado." }, 400);
      if (body.aceite !== true) return json({ error: "É necessário aceitar a declaração para assinar." }, 400);
      if (!bcrypt.compareSync(senha, cred.senha_hash)) {
        await log(cred.cpf, cred.id, "assinar-termo-ferramenta", false, { id }, req);
        return json({ error: "Senha incorreta." }, 401);
      }
      const { data: v } = await sb.from("ferramentas_vinculos")
        .select("id, ferramenta_id, ferramentas_ids, data_vinculo, status, assinado_em")
        .eq("id", id).eq("funcionario_id", String(cred.funcionario_id)).maybeSingle();
      const erro = erroAssinaturaTermo(v as any);
      if (erro) return json({ error: erro }, v ? 400 : 404);
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
      const dispositivo = req.headers.get("user-agent") || "";
      const assinadoEm = new Date().toISOString();
      const hash = (await sha256Hex(conteudoAssinaturaTermo({
        vinculoId: id, funcionarioId: String(cred.funcionario_id), cpf: cred.cpf,
        ferramentasIds: idsFerramentasDoVinculo(v as any), dataVinculo: (v as any).data_vinculo ?? "",
        assinadoEm, ip, dispositivo,
      }))).toUpperCase();
      const { data: gravado, error: upErr } = await sb.from("ferramentas_vinculos").update({
        assinado_em: assinadoEm,
        assinatura_ip: ip,
        assinatura_dispositivo: dispositivo.slice(0, 300),
        assinatura_hash: hash,
      }).eq("id", id).eq("funcionario_id", String(cred.funcionario_id)).is("assinado_em", null).select("id");
      if (upErr) return json({ error: "Não foi possível registrar a assinatura." }, 500);
      if (!gravado?.length) return json({ error: "Termo já assinado." }, 400);
      await log(cred.cpf, cred.id, "assinar-termo-ferramenta", true, { id, hash }, req);
      return json({ ok: true, assinado_em: assinadoEm, hash, ip });
    }

    // ---- HOME resumo do funcionário ----
    if (action === "func-home-resumo") {
      if (cred.tipo_acesso !== "funcionario") return json({ error: "Acesso negado." }, 403);
      const [{ count: holCount }, { count: solPend }, { count: ferPend }] = await Promise.all([
        sb.from("portal_holerites").select("id", { count: "exact", head: true }).eq("funcionario_id", cred.funcionario_id).is("visualizado_em", null),
        sb.from("portal_solicitacoes_rh").select("id", { count: "exact", head: true }).eq("funcionario_id", cred.funcionario_id).in("status", ["aberta", "em_analise"]),
        sb.from("ferias").select("id", { count: "exact", head: true }).eq("funcionario_id", cred.funcionario_id).in("status", ["solicitada", "pendente"]),
      ]);
      return json({
        holerites_nao_lidos: holCount ?? 0,
        solicitacoes_pendentes: solPend ?? 0,
        ferias_pendentes: ferPend ?? 0,
      });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error("[portal-api] error:", e);
    return json({ error: "Erro inesperado." }, 500);
  }
});

export default __slot.dispatch;
