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

/** Usa o mesmo envio com intervalo e destinatários cadastrados do SGM. */
export async function enviarAgendamentoEntrevistador(
  dados: AvisoAgendamento,
  enviar: (telefone: string, mensagem: string) => Promise<ResultadoEnvioWhatsapp>,
): Promise<ResultadoEnvioWhatsapp> {
  if (!dados.entrevistador) return { success: false, error: 'Cargo sem "Quem entrevista" cadastrado.' };
  if (!dados.entrevistador.telefone) return { success: false, error: `${dados.entrevistador.nome} não tem telefone/WhatsApp cadastrado.` };
  const mensagem =
    `Olá, ${dados.entrevistador.nome}!\n\nEntrevista técnica agendada:\n\n` +
    `Processo seletivo: ${dados.processo}\nCargo: ${dados.cargo || "-"}\nCandidato: ${dados.candidato}\n\n` +
    `📅 Dia: ${dados.data.split("-").reverse().join("/")}\n🕒 Horário: ${dados.hora}\n📍 Local: ${dados.local.trim()}\n\n` +
    `Departamento de Recursos Humanos\nLASANT CONSTRUÇÕES LTDA.`;
  try {
    return await enviar(dados.entrevistador.telefone, mensagem);
  } catch (erro) {
    return { success: false, error: erro instanceof Error ? erro.message : "Envio não confirmado." };
  }
}