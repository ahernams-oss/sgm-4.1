import type { SupabaseClient } from "@supabase/supabase-js";
import { criarPdfCartoesCesta } from "./cestaNatal";
import { telefoneWhatsappCesta, type ResultadoEnvioCesta } from "./cestaWhatsapp";

export async function enviarCartaoCestaServidor(db: SupabaseClient, cartaoId: string, token: string | undefined, logo: string | null = null): Promise<ResultadoEnvioCesta> {
  const { data: permitido, error: erroPermissao } = await db.rpc("has_module", { _modulo: "funcionarios" });
  if (erroPermissao || permitido !== true) throw new Error("Sem permissão para enviar cartões da campanha.");
  const { data: cartao, error } = await db.from("cestas_natal").select("funcionario_id,codigo,controle,campanha,data_retirada,local_retirada").eq("id", cartaoId).maybeSingle();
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
    dataRetirada: cartao.data_retirada ? new Date(`${cartao.data_retirada}T12:00:00`).toLocaleDateString("pt-BR") : "—",
  }], cartao.campanha, logo, true);
  try {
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
    return { status: "aceito", mensagem: "Envio aceito pelo WhatsApp; entrega no aparelho não confirmada." };
  } catch {
    return { status: "incerto", mensagem: "Não foi possível confirmar o envio; confira o WhatsApp antes de reenviar." };
  }
}