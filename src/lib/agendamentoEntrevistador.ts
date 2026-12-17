import type { ResultadoEnvioWhatsapp } from "./confirmacaoEnvioWhatsapp";

export const TITULO_AGENDAMENTO_TECNICO = "Processo Seletivo - Agendamento Entrevista Técnica";

interface AvisoAgendamento {
  entrevistador: { nome: string; telefone: string } | null;
  candidato: string;
  processo: string;
  rp: string | number;
  cargo: string;
  data: string;
  hora: string;
  local: string;
}

function detalhesAgendamento(dados: AvisoAgendamento): string {
  const entrevistador = dados.entrevistador?.nome.trim() || "Não definido no cadastro do cargo";
  return (
    `*${TITULO_AGENDAMENTO_TECNICO}*\n\n` +
    `RP Nº: ${dados.rp || "-"}\n` +
    `Processo seletivo: ${dados.processo}\n` +
    `Cargo: ${dados.cargo || "-"}\n` +
    `Candidato: ${dados.candidato}\n` +
    `Entrevistador: ${entrevistador}\n\n` +
    `📅 Dia: ${dados.data.split("-").reverse().join("/")}\n` +
    `🕒 Horário: ${dados.hora}\n` +
    `📍 Local: ${dados.local.trim()}`
  );
}

/** Texto enviado diretamente ao candidato, com o mesmo identificador do aviso geral. */
export function mensagemAgendamentoCandidato(dados: AvisoAgendamento): string {
  return (
    `Olá, ${dados.candidato}! Tudo bem?\n\n${detalhesAgendamento(dados)}\n\n` +
    `Por favor, chegue com antecedência e leve um documento com foto.\n\n` +
    `Departamento de Recursos Humanos\nLASANT CONSTRUÇÕES LTDA.`
  );
}

/** Destino e texto da cópia do entrevistador, ou o motivo de não haver para quem enviar. */
export function mensagemAgendamentoEntrevistador(
  dados: AvisoAgendamento,
): { telefone: string; mensagem: string } | { erro: string } {
  if (!dados.entrevistador) return { erro: 'Cargo sem "Quem entrevista" cadastrado.' };
  if (!dados.entrevistador.telefone) return { erro: `${dados.entrevistador.nome} não tem telefone/WhatsApp cadastrado.` };
  const mensagem =
    `Olá, ${dados.entrevistador.nome}!\n\n${detalhesAgendamento(dados)}\n\n` +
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
