export interface OpcaoCentroCustoCompras {
  id: string;
  nome: string;
}

interface RegistroVinculadoRequisicao {
  requisicaoId: string;
}

interface RequisicaoCentroCusto {
  id: string;
  centroCusto: string;
  centroCustoNome: string;
}

export function centroCustoDaRequisicao(requisicao: RequisicaoCentroCusto | undefined): OpcaoCentroCustoCompras | null {
  if (!requisicao) return null;
  const id = requisicao.centroCusto || requisicao.centroCustoNome;
  const nome = requisicao.centroCustoNome || requisicao.centroCusto;
  return id && nome ? { id, nome } : null;
}

export function opcoesCentroCustoCompras<T extends RegistroVinculadoRequisicao>(
  registros: T[],
  requisicoes: RequisicaoCentroCusto[],
): OpcaoCentroCustoCompras[] {
  const requisicoesPorId = new Map(requisicoes.map(requisicao => [requisicao.id, requisicao]));
  const opcoes = new Map<string, OpcaoCentroCustoCompras>();
  for (const registro of registros) {
    const opcao = centroCustoDaRequisicao(requisicoesPorId.get(registro.requisicaoId));
    if (opcao) opcoes.set(opcao.id, opcao);
  }
  return Array.from(opcoes.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function correspondeCentroCustoCompras(
  registro: RegistroVinculadoRequisicao,
  requisicoes: RequisicaoCentroCusto[],
  centroCustoSelecionado: string,
): boolean {
  if (centroCustoSelecionado === "Todos") return true;
  const requisicao = requisicoes.find(item => item.id === registro.requisicaoId);
  return centroCustoDaRequisicao(requisicao)?.id === centroCustoSelecionado;
}

/** Chave de comparação de um nome de centro de custo, sem diferenciar maiúsculas ou espaços nas pontas. */
export function chaveCentroCusto(nome: string): string {
  return nome.trim().toLocaleLowerCase("pt-BR");
}

/**
 * Centros de custo exibidos em um título de Contas a Pagar: o da Ordem de Compra
 * (vindo da requisição) vem primeiro, seguido dos centros lançados no próprio título,
 * sem repetir nomes.
 */
export function centrosCustoDoTitulo(
  requisicaoDaOrdem: RequisicaoCentroCusto | undefined,
  nomesDoTitulo: Array<string | null | undefined>,
): string[] {
  const nomes: string[] = [];
  const vistos = new Set<string>();
  const incluir = (nome: string | null | undefined) => {
    const limpo = (nome ?? "").trim();
    if (!limpo) return;
    const chave = chaveCentroCusto(limpo);
    if (vistos.has(chave)) return;
    vistos.add(chave);
    nomes.push(limpo);
  };
  incluir(centroCustoDaRequisicao(requisicaoDaOrdem)?.nome);
  for (const nome of nomesDoTitulo) incluir(nome);
  return nomes;
}
