import { z } from 'zod';

export const LIMITE_COMPROVANTE = 200 * 1024;
export const MAX_COMPROVANTES = 3;
const tipos: Record<string, string> = {
  pdf: 'application/pdf', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff',
};
export const ACCEPT_COMPROVANTES = Object.keys(tipos).map(ext => `.${ext}`).join(',');
export function tipoComprovante(nome: string): string {
  const ext = nome.split('.').pop()?.toLowerCase() ?? '';
  const mime = tipos[ext];
  if (!mime) throw new Error('Use PDF, Excel, Word ou imagem (JPG, PNG, WEBP, GIF, BMP ou TIFF).');
  return mime;
}
export function validarArquivosComprovantes(arquivos: { name: string; size: number }[], existentes = 0) {
  if (arquivos.length + existentes > MAX_COMPROVANTES) throw new Error('São permitidos no máximo 3 comprovantes por pagamento.');
  for (const arquivo of arquivos) {
    tipoComprovante(arquivo.name);
    if (!arquivo.size || arquivo.size >= LIMITE_COMPROVANTE) throw new Error(`${arquivo.name}: o arquivo deve ser menor que 200 KB e não pode estar vazio.`);
    if (arquivo.name.length > 180) throw new Error('O nome do arquivo deve ter até 180 caracteres.');
  }
}
export const comprovanteNovoSchema = z.object({
  nome: z.string().min(1).max(180).refine(nome => { try { tipoComprovante(nome); return true; } catch { return false; } }, 'Formato de comprovante não permitido.'),
  base64: z.string().min(4).max(Math.ceil(LIMITE_COMPROVANTE / 3) * 4).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/, 'Comprovante inválido.'),
});
export type ComprovanteNovo = z.infer<typeof comprovanteNovoSchema>;
export const comprovanteSalvoSchema = z.object({ nome: z.string().min(1).max(180), path: z.string().min(1).max(500), tamanho: z.number().int().positive().lt(LIMITE_COMPROVANTE), tipo: z.string().max(150) });
export type ComprovantePagamento = z.infer<typeof comprovanteSalvoSchema>;
export function comprovantesSalvos(value: unknown): ComprovantePagamento[] {
  const parsed = z.array(comprovanteSalvoSchema).max(MAX_COMPROVANTES).safeParse(value ?? []);
  if (!parsed.success) throw new Error('Os comprovantes salvos são inválidos. Atualize a tela.');
  return parsed.data;
}
export async function lerComprovante(file: File): Promise<ComprovanteNovo> {
  validarArquivosComprovantes([file]);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o comprovante.'));
    reader.onload = () => resolve(comprovanteNovoSchema.parse({ nome: file.name, base64: String(reader.result).split(',')[1] }));
    reader.readAsDataURL(file);
  });
}
