// Formatos trocados com o aplicativo de celular. Builds instalados continuam usando estes campos:
// acrescente campos, não renomeie nem remova (skill expo-backend-api, seção 4).
import { z } from "zod/v4";

export const PerfilApp = z.object({
  nome: z.string(),
  email: z.string(),
  verSolicitacoes: z.boolean(),
  verOrdens: z.boolean(),
  aprovarSolicitacoes: z.boolean(),
  limiteAprovacaoOs: z.number(),
});

export const SolicitacaoResumo = z.object({
  id: z.uuid(),
  numero: z.string(),
  cliente: z.string(),
  local: z.string(),
  descricao: z.string(),
  situacao: z.string(),
  prioridade: z.string(),
  solicitante: z.string(),
  criadaEm: z.string(),
  fotos: z.number(),
});

export const SolicitacaoDetalhe = SolicitacaoResumo.extend({
  tipo: z.string(),
  equipamento: z.string(),
  observacoes: z.string(),
  ressalva: z.string(),
  imagens: z.array(z.string()),
  historico: z.array(z.object({ situacao: z.string(), data: z.string(), usuario: z.string() })),
  podeAprovar: z.boolean(),
  motivoSemAprovacao: z.string(),
});

export const OrdemResumo = z.object({
  id: z.uuid(),
  numero: z.string(),
  solicitacao: z.string(),
  cliente: z.string(),
  local: z.string(),
  descricao: z.string(),
  situacao: z.string(),
  prioridade: z.string(),
  servico: z.string(),
  criadaEm: z.string(),
});

export const OrdemDetalhe = OrdemResumo.extend({
  categoria: z.string(),
  solicitante: z.string(),
  inicio: z.string(),
  termino: z.string(),
  ressalva: z.string(),
  conclusao: z.string(),
  profissionais: z.array(z.string()),
  historico: z.array(z.object({ situacao: z.string(), data: z.string(), usuario: z.string() })),
});

export const FiltroLista = z.object({
  situacao: z.string().trim().max(60).optional(),
  busca: z.string().trim().max(80).optional(),
});
