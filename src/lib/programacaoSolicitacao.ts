import { z } from "zod";

const inicioSchema = z.object({
  data: z.string().date("Informe uma data de início válida."),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe uma hora de início válida."),
});

export function programacaoSolicitacao(programado: boolean, data: string, hora: string) {
  if (!programado) return { programado: false, data_inicio_programado: null, hora_inicio_programado: null };
  const inicio = inicioSchema.parse({ data, hora });
  return { programado: true, data_inicio_programado: inicio.data, hora_inicio_programado: inicio.hora };
}