import { z } from "zod";

export const duplicarPlanoPmocSchema = z.object({
  planoId: z.string().uuid(),
  titulo: z.string().trim().min(1, "Informe o título da cópia.").max(200, "O título deve ter até 200 caracteres."),
});

export type DuplicarPlanoPmocInput = z.infer<typeof duplicarPlanoPmocSchema>;