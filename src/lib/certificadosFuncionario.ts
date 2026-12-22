/** Certificados de cursos que o funcionário anexa no Portal de RH. */
export const BUCKET_CERTIFICADOS = "funcionarios-certificados";
export const TAMANHO_MAXIMO_CERTIFICADO = 5 * 1024 * 1024;
export const TIPOS_CERTIFICADO = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

/** Depois de enviado, o certificado só é excluído pela gestão, no cadastro do funcionário. */
export const MSG_EXCLUSAO_SO_GESTAO = "Certificados enviados só podem ser excluídos pelo RH.";

export interface CertificadoFuncionario {
  id: string;
  titulo: string;
  instituicao: string | null;
  carga_horaria: string | null;
  data_conclusao: string | null;
  arquivo_nome: string;
  arquivo_path?: string;
  enviado_por: string;
  created_at: string;
}

export interface EnvioCertificado {
  titulo: string;
  arquivo: { tamanho: number; tipo: string } | null;
}

/** Devolve a mensagem do que impede o envio, ou null quando o certificado pode ser enviado. */
export function erroEnvioCertificado(envio: EnvioCertificado): string | null {
  if (!envio.titulo.trim()) return "Informe o nome do curso.";
  if (!envio.arquivo) return "Anexe o arquivo do certificado.";
  if (!(TIPOS_CERTIFICADO as readonly string[]).includes(envio.arquivo.tipo)) {
    return "Envie o certificado em PDF ou imagem (JPG, PNG ou WebP).";
  }
  if (envio.arquivo.tamanho <= 0) return "O arquivo do certificado está vazio.";
  if (envio.arquivo.tamanho > TAMANHO_MAXIMO_CERTIFICADO) return "O certificado deve ter no máximo 5 MB.";
  return null;
}

/** Data AAAA-MM-DD exibida como DD/MM/AAAA, sem deslocamento de fuso. */
export function dataCertificado(data: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
}
