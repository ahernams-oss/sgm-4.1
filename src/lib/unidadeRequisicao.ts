/**
 * A requisição guarda o nome da unidade como texto. Se o cliente é renomeado depois
 * (ex.: "-MGI" para "- MGI"), as requisições antigas ficam com a grafia anterior.
 * A chave ignora maiúsculas, acentos, espaços e a forma do hífen para tratar as
 * duas grafias como a mesma unidade no filtro, sem alterar o registro.
 */
export function chaveUnidade(nome: string | null | undefined): string {
  return (nome ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, "");
}

export function mesmaUnidade(a: string | null | undefined, b: string | null | undefined): boolean {
  return chaveUnidade(a) === chaveUnidade(b);
}

/**
 * Uma opção por unidade: o nome do cadastro atual prevalece sobre grafias antigas
 * encontradas nas requisições; unidades sem cadastro continuam filtráveis.
 */
export function opcoesUnidades(nomesCadastro: string[], nomesRequisicoes: string[]): string[] {
  const porChave = new Map<string, string>();
  for (const nome of [...nomesCadastro, ...nomesRequisicoes]) {
    const chave = chaveUnidade(nome);
    if (chave && !porChave.has(chave)) porChave.set(chave, nome.trim());
  }
  return Array.from(porChave.values()).sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
}

/**
 * Cliente do cadastro que corresponde à unidade da requisição. O funcionário é gravado
 * com o ID do cliente, nunca com o nome; sem correspondência única devolve "" para que
 * a contratação pare em vez de gravar um vínculo errado.
 */
export function clienteIdDaUnidade(
  unidade: string | null | undefined,
  clientes: { id: string; nome: string }[],
): string {
  const texto = (unidade ?? "").trim();
  if (!texto) return "";
  const porId = clientes.find((c) => c.id === texto);
  if (porId) return porId.id;
  const porNome = clientes.filter((c) => mesmaUnidade(c.nome, texto));
  return porNome.length === 1 ? porNome[0].id : "";
}
