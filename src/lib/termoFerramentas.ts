// Regras da assinatura eletrônica do Termo de Responsabilidade de ferramentas,
// compartilhadas entre o Portal do Colaborador (servidor) e as telas.

export interface VinculoParaAssinatura {
  status?: string | null;
  assinado_em?: string | null;
}

/** Motivo que impede a assinatura; null quando o termo pode ser assinado. */
export function erroAssinaturaTermo(vinculo: VinculoParaAssinatura | null | undefined): string | null {
  if (!vinculo) return "Termo não encontrado.";
  if (vinculo.assinado_em) return "Termo já assinado.";
  if ((vinculo.status ?? "Ativo") !== "Ativo") return "As ferramentas deste termo já foram devolvidas.";
  return null;
}

/** IDs das ferramentas do vínculo, aceitando o formato antigo de ferramenta única. */
export function idsFerramentasDoVinculo(v: { ferramentas_ids?: unknown; ferramenta_id?: string | null }): string[] {
  if (Array.isArray(v.ferramentas_ids) && v.ferramentas_ids.length > 0) return v.ferramentas_ids.map(String);
  return v.ferramenta_id ? [String(v.ferramenta_id)] : [];
}

export interface DadosAssinaturaTermo {
  vinculoId: string;
  funcionarioId: string;
  cpf: string;
  ferramentasIds: string[];
  dataVinculo: string;
  assinadoEm: string;
  ip: string;
  dispositivo: string;
}

/** Texto que gera o código SHA-256: amarra a assinatura ao funcionário e às ferramentas do termo. */
export function conteudoAssinaturaTermo(d: DadosAssinaturaTermo): string {
  const ferramentas = [...d.ferramentasIds].sort().join(",");
  return [d.vinculoId, d.cpf, d.funcionarioId, ferramentas, d.dataVinculo, d.assinadoEm, d.ip, d.dispositivo].join("|");
}

export function formatarAssinaturaTermo(assinadoEm: string): string {
  const dt = new Date(assinadoEm);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ---- Assinatura do responsável pela entrega (usuário do SGM) ----

/** Permissão do perfil exigida para assinar como responsável pela entrega. */
export const PERMISSAO_ASSINAR_ENTREGA = "ferramentas.vincular_funcionario";

export interface VinculoParaAssinaturaEntrega {
  status?: string | null;
  entrega_assinado_em?: string | null;
}

/** Motivo que impede a assinatura de quem entrega; null quando pode assinar. */
export function erroAssinaturaEntrega(vinculo: VinculoParaAssinaturaEntrega | null | undefined): string | null {
  if (!vinculo) return "Termo não encontrado.";
  if (vinculo.entrega_assinado_em) return "A entrega deste termo já foi assinada.";
  if ((vinculo.status ?? "Ativo") !== "Ativo") return "As ferramentas deste termo já foram devolvidas.";
  return null;
}

export interface DadosAssinaturaEntrega {
  vinculoId: string;
  usuarioId: string;
  funcionarioId: string;
  ferramentasIds: string[];
  dataVinculo: string;
  assinadoEm: string;
  ip: string;
}

/** Texto que gera o código SHA-256 da entrega: amarra quem entregou ao funcionário e às ferramentas. */
export function conteudoAssinaturaEntrega(d: DadosAssinaturaEntrega): string {
  const ferramentas = [...d.ferramentasIds].sort().join(",");
  return ["ENTREGA", d.vinculoId, d.usuarioId, d.funcionarioId, ferramentas, d.dataVinculo, d.assinadoEm, d.ip].join("|");
}

// ---- Edição do vínculo ----

/** Motivo que impede editar o vínculo; null enquanto ninguém assinou o termo. */
export function erroEdicaoVinculo(v: { status?: string | null; assinadoEm?: string | null; entregaAssinadoEm?: string | null } | null | undefined): string | null {
  if (!v) return "Vínculo não encontrado.";
  if ((v.status ?? "Ativo") !== "Ativo") return "As ferramentas deste vínculo já foram devolvidas.";
  if (v.assinadoEm || v.entregaAssinadoEm) return "Este termo já foi assinado e não pode mais ser editado.";
  return null;
}
