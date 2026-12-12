import type { SupabaseClient } from "@supabase/supabase-js";
import { criarPdfCartoesCesta, formatarRetiradaKit } from "./cestaNatal";
import { telefoneWhatsappCesta, MENSAGEM_CESTA_NATAL, type ResultadoEnvioCesta } from "./cestaWhatsapp";
const esperar = (segundos: number) => new Promise<void>(r => setTimeout(r, segundos * 1000));

/** Campaign announcement sent ahead of the card. Never blocks the card send. */
async function enviarMensagemCesta(db: SupabaseClient, token: string, telefone: string): Promise<ResultadoEnvioCesta> {
  try {
    const response = await fetch("https://plugsend.uazapi.com/send/text", {
      method: "POST", headers: { "Content-Type": "application/json", token },
      body: JSON.stringify({ number: telefone, text: MENSAGEM_CESTA_NATAL, linkPreview: false }),
      signal: AbortSignal.timeout(12000),
    });
    const corpo = await response.text();
    if (!response.ok) {
      console.error(`Mensagem WhatsApp [${response.status}]: ${corpo}`);
      return response.status >= 500
        ? { status: "incerto", mensagem: "mensagem de orientação indisponível" }
        : { status: "falhou", mensagem: "mensagem de orientação recusada" };
    }
    try {
      const resposta = JSON.parse(corpo) as Record<string, unknown>;
      if (resposta['error'] || resposta['success'] === false) return { status: "falhou", mensagem: "mensagem de orientação recusada" };
    } catch { return { status: "incerto", mensagem: "mensagem de orientação não confirmada" }; }
    return { status: "aceito", mensagem: "mensagem de orientação enviada" };
  } catch {
    return { status: "incerto", mensagem: "mensagem de orientação não confirmada" };
  }
}

export async function enviarCartaoCestaServidor(db: SupabaseClient, cartaoId: string, token: string | undefined, logo: string | null = null, esperaCartaoSegundos = 12): Promise<ResultadoEnvioCesta> {
  const { data: permitido, error: erroPermissao } = await db.rpc("has_module", { _modulo: "campanhas" });
  if (erroPermissao || permitido !== true) throw new Error("Sem permissão para enviar cartões da campanha.");
  const { data: cartao, error } = await db.from("cestas_natal").select("funcionario_id,codigo,controle,campanha,data_retirada,hora_retirada,local_retirada").eq("id", cartaoId).maybeSingle();
  if (error || !cartao) throw new Error("Cartão não encontrado ou sem acesso.");
  const { data: funcionario, error: erroFuncionario } = await db.from("funcionarios").select("nome,cpf,telefone_whatsapp,cliente_id").eq("id", cartao.funcionario_id).maybeSingle();
  if (erroFuncionario || !funcionario) throw new Error("Funcionário não encontrado ou sem acesso ao cliente.");
  const telefone = telefoneWhatsappCesta(funcionario.telefone_whatsapp);
  if (!telefone) return { status: "falhou", mensagem: "Cadastre um telefone WhatsApp válido na ficha do funcionário." };
  if (!token) return { status: "falhou", mensagem: "Serviço de WhatsApp não configurado." };
  let local = "—";
  if (funcionario.cliente_id) {
    const { data: cliente, error: erroCliente } = await db.from("clientes").select("nome").eq("id", funcionario.cliente_id).maybeSingle();
    if (erroCliente || !cliente) throw new Error("Cliente não encontrado ou sem acesso.");
    local = cliente.nome;
  }
  const pdf = await criarPdfCartoesCesta([{
    codigo: cartao.codigo, controle: cartao.controle, nome: funcionario.nome, cpf: funcionario.cpf ?? "", local, localRetirada: cartao.local_retirada ?? "",
    dataRetirada: formatarRetiradaKit(cartao.data_retirada, cartao.hora_retirada),
  }], cartao.campanha, logo, true);
  const aviso = await enviarMensagemCesta(db, token, telefone);
  try {
    // The orientation message waited in the browser; the card waits its own campaign interval.
    await esperar(esperaCartaoSegundos);
    const response = await fetch("https://plugsend.uazapi.com/send/media", {
      method: "POST", headers: { "Content-Type": "application/json", token },
      body: JSON.stringify({ number: telefone, type: "document", file: pdf.output("datauristring"), docName: `cartao-${cartao.controle}.pdf`, caption: `${cartao.campanha} — ${funcionario.nome}\nSeu cartão para retirada da cesta de Natal. Controle ${cartao.controle}.` }),
      signal: AbortSignal.timeout(20000),
    });
    const texto = await response.text();
    if (!response.ok) {
      console.error(`Cartão WhatsApp [${response.status}]: ${texto}`);
      return response.status >= 500
        ? { status: "incerto", mensagem: `WhatsApp indisponível (${response.status}); confira antes de reenviar.` }
        : { status: "falhou", mensagem: `WhatsApp recusou o envio (${response.status}).` };
    }
    let resposta: Record<string, unknown>;
    try { resposta = JSON.parse(texto); } catch { return { status: "incerto", mensagem: "Resposta não reconhecida; confira o WhatsApp antes de reenviar." }; }
    if (resposta['error'] || resposta['success'] === false) return { status: "falhou", mensagem: "WhatsApp recusou o cartão. Verifique a conexão." };
    return aviso.status === "aceito"
      ? { status: "aceito", mensagem: "Envio aceito pelo WhatsApp; entrega no aparelho não confirmada." }
      : { status: "aceito", mensagem: `Envio aceito pelo WhatsApp; entrega no aparelho não confirmada. ${aviso.mensagem}; confira na conversa antes de reenviar.` };
  } catch {
    return { status: "incerto", mensagem: "Não foi possível confirmar o envio; confira o WhatsApp antes de reenviar." };
  }
}
