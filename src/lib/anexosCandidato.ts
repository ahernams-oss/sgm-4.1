// A lista de processos seletivos chega "leve": os anexos vêm só com o nome, sem o conteúdo.
// Estas regras impedem que um anexo sem conteúdo seja baixado ou gravado por cima do original.
export interface AnexoComConteudo { nome: string; tipo: string; base64: string }

export function anexoTemConteudo(a: { base64?: string | null } | null | undefined): boolean {
  return typeof a?.base64 === "string" && a.base64.startsWith("data:") && a.base64.indexOf(",") > 0;
}

/** Devolve os anexos a gravar, recuperando do registro salvo o conteúdo dos que vieram só com o nome. */
export function preservarConteudoAnexos<T extends AnexoComConteudo>(novos: T[], salvos: AnexoComConteudo[]): AnexoComConteudo[] {
  const usados = new Set<number>();
  return novos.map((a) => {
    if (anexoTemConteudo(a)) return { nome: a.nome, tipo: a.tipo, base64: a.base64 };
    const i = salvos.findIndex((s, idx) => !usados.has(idx) && s.nome === a.nome && anexoTemConteudo(s));
    const salvo = i >= 0 ? salvos[i] : undefined;
    if (!salvo) return { nome: a.nome, tipo: a.tipo, base64: a.base64 ?? "" };
    usados.add(i);
    return { nome: salvo.nome, tipo: salvo.tipo, base64: salvo.base64 };
  });
}

/** Localiza, no processo carregado por completo, o anexo que a tela mostrou só pelo nome. */
export function localizarAnexoCompleto(anexos: AnexoComConteudo[] | undefined, indice: number, nome: string): AnexoComConteudo | null {
  const lista = anexos ?? [];
  const naPosicao = lista[indice];
  if (naPosicao && naPosicao.nome === nome && anexoTemConteudo(naPosicao)) return naPosicao;
  return lista.find((a) => a.nome === nome && anexoTemConteudo(a)) ?? null;
}
