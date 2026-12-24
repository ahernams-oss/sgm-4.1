/**
 * Cargo de cada item de mão de obra da tabela de preços.
 * O item guarda só o nome do funcionário; o cargo vem do cadastro de
 * funcionários, casando pelo nome (sem acento, caixa e espaços extras).
 * Homônimos com cargos diferentes ficam sem cargo, para não exibir um cargo errado.
 */
export interface FuncionarioCargo { nome: string; cargoId: string; status?: string }
export interface CargoNome { id: string; nome: string }

export function chaveNomeFuncionario(nome: string | null | undefined): string {
  return (nome ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function mapaCargoPorNome(
  funcionarios: readonly FuncionarioCargo[],
  cargos: readonly CargoNome[],
): Map<string, string> {
  const nomeCargo = new Map(cargos.map((c) => [String(c.id), c.nome]));
  const porNome = new Map<string, FuncionarioCargo[]>();
  for (const f of funcionarios) {
    const chave = chaveNomeFuncionario(f.nome);
    if (!chave) continue;
    const lista = porNome.get(chave);
    if (lista) lista.push(f);
    else porNome.set(chave, [f]);
  }
  const mapa = new Map<string, string>();
  for (const [chave, lista] of porNome) {
    const ativos = lista.filter((f) => f.status !== "Inativo");
    const candidatos = ativos.length > 0 ? ativos : lista;
    const nomes = new Set(
      candidatos.map((f) => nomeCargo.get(String(f.cargoId)) ?? "").filter((n) => n !== ""),
    );
    if (nomes.size === 1) mapa.set(chave, [...nomes][0] ?? "");
  }
  return mapa;
}

export function cargoDoItemMaoObra(mapa: Map<string, string>, descricao: string): string {
  return mapa.get(chaveNomeFuncionario(descricao)) ?? "";
}
