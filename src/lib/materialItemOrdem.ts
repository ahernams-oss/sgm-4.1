/** O item da ordem de compra guarda o id do item da requisição, não o do material:
 *  o cadastro (código, tipo, grupo) é sempre alcançado pela requisição de origem. */
interface ReqComItens { itens?: { id: string; materialId: string }[] | null }

/** Id do material cadastrado de cada item de ordem de compra. */
export function materialIdPorItemOrdem(requisicoes: ReqComItens[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of requisicoes) for (const i of r.itens ?? []) if (i.id && i.materialId) m.set(i.id, i.materialId);
  return m;
}

/** Material cadastrado de cada item de ordem de compra; aceita também o próprio id do material. */
export function materiaisPorItemOrdem<M extends { id: string }>(requisicoes: ReqComItens[], materiais: M[]): Map<string, M> {
  const porId = new Map(materiais.map((x) => [x.id, x] as const));
  const m = new Map<string, M>(porId);
  for (const [itemId, materialId] of materialIdPorItemOrdem(requisicoes)) {
    const mat = porId.get(materialId);
    if (mat) m.set(itemId, mat);
  }
  return m;
}
