import type { ResultadoEnvioWhatsapp } from "./confirmacaoEnvioWhatsapp";

interface AvisoAgendamento {
  entrevistador: { nome: string; telefone: string } | null;
  candidato: string;
  processo: string;
  cargo: string;
  data: string;
  hora: string;
  local: string;
}

/** Destino e texto do aviso, ou o motivo de não haver para quem enviar. */
export function mensagemAgendamentoEntrevistador(
  dados: AvisoAgendamento,
): { telefone: string; mensagem: string } | { erro: string } {
  if (!dados.entrevistador) return { erro: 'Cargo sem "Quem entrevista" cadastrado.' };
  if (!dados.entrevistador.telefone) return { erro: `${dados.entrevistador.nome} não tem telefone/WhatsApp cadastrado.` };
  const mensagem =
    `Olá, ${dados.entrevistador.nome}!\n\nEntrevista técnica agendada:\n\n` +
    `Processo seletivo: ${dados.processo}\nCargo: ${dados.cargo || "-"}\nCandidato: ${dados.candidato}\n\n` +
    `📅 Dia: ${dados.data.split("-").reverse().join("/")}\n🕒 Horário: ${dados.hora}\n📍 Local: ${dados.local.trim()}\n\n` +
    `Departamento de Recursos Humanos\nLASANT CONSTRUÇÕES LTDA.`;
  return { telefone: dados.entrevistador.telefone, mensagem };
}

/** Usa o mesmo envio com intervalo e destinatários cadastrados do SGM. */
export async function enviarAgendamentoEntrevistador(
  dados: AvisoAgendamento,
  enviar: (telefone: string, mensagem: string) => Promise<ResultadoEnvioWhatsapp>,
): Promise<ResultadoEnvioWhatsapp> {
  const aviso = mensagemAgendamentoEntrevistador(dados);
  if ("erro" in aviso) return { success: false, error: aviso.erro };
  try {
    return await enviar(aviso.telefone, aviso.mensagem);
  } catch (erro) {
    return { success: false, error: erro instanceof Error ? erro.message : "Envio não confirmado." };
  }
}
