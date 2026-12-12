import { z } from "zod";

export const buscaMateriaisSchema = z.object({ busca: z.string().max(500), grupo: z.string().max(100), offset: z.number().int().min(0).max(1000000) });
export const materialRequisicaoSchema = z.object({
  id: z.string(), codigo: z.string(), descricao: z.string(), nome_pratico: z.string(),
  unidade_medida: z.string(), categoria_id: z.string(), fabricante_id: z.string(),
});
export const blocoMateriaisSchema = z.object({ total: z.number(), itens: z.array(materialRequisicaoSchema) });
export type MaterialRequisicao = {
  id: string; codigo: string; descricao: string; nomePratico: string;
  unidadeMedida: string; categoriaId: string; fabricanteId: string;
};
export const materialDaConsulta = (m: z.infer<typeof materialRequisicaoSchema>): MaterialRequisicao => ({
  id: m.id, codigo: m.codigo, descricao: m.descricao, nomePratico: m.nome_pratico,
  unidadeMedida: m.unidade_medida, categoriaId: m.categoria_id, fabricanteId: m.fabricante_id,
});
export function deveAnteciparMateriais(pagina: number, carregados: number, total: number) {
  return carregados < total && pagina >= Math.ceil(carregados / 5) - 1;
}
export function chaveBuscaMateriais(busca: string) {
  return busca.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}