// Monta o resumo da solicitação de compra enviado ao E-mail Compras da empresa.
// Só lê o que está gravado na requisição; nada vem do navegador.

const MAX_ITENS = 50
const FUSO = 'America/Sao_Paulo'

const PRIORIDADE: Record<string, string> = {
  Baixa: 'BAIXA', Normal: 'NORMAL', 'Média': 'MÉDIA', Alta: 'ALTA', Urgente: 'URGENTE',
}

const texto = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max)

/** "a@x.com; b@y.com" → endereços válidos, sem repetição (no máximo 5). */
export function emailsCompras(campo: unknown): string[] {
  const re = /^[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"']+$/
  const lista = String(campo ?? '')
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => re.test(e))
  return [...new Set(lista)].slice(0, 5)
}

export function resumoRequisicao(r: Record<string, any>) {
  const criada = r['data_criacao'] ? new Date(r['data_criacao']) : null
  const valida = criada && !Number.isNaN(criada.getTime()) ? criada : null
  const ano = valida
    ? new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, year: 'numeric' }).format(valida)
    : ''
  const prazo = texto(r['prazo_desejado'], 10)
  const [pa, pm, pd] = prazo.split('-')
  const todos: any[] = Array.isArray(r['itens']) ? r['itens'] : []

  return {
    pedido: ano ? `${r['numero'] ?? ''}/${ano}` : String(r['numero'] ?? ''),
    dataSolicitacao: valida
      ? new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(valida)
      : '',
    solicitante: texto(r['solicitante'], 200),
    cliente: texto(r['centro_custo_nome'], 200),
    localEntrega: texto(r['local_entrega'], 300),
    prioridade: PRIORIDADE[r['urgencia']] ?? texto(r['urgencia'], 30).toUpperCase(),
    entregaPrevista: pa && pm && pd ? `${pd}/${pm}/${pa}` : '',
    justificativa: texto(r['justificativa'], 1500),
    itens: todos.slice(0, MAX_ITENS).map((i) => ({
      descricao: texto(i?.descricao, 300) || 'Item sem descrição',
      quantidade: new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(Number(i?.quantidade) || 0),
      unidade: texto(i?.unidadeMedida, 20),
      fabricante: texto(i?.fabricanteNome, 120),
    })),
    itensOmitidos: Math.max(0, todos.length - MAX_ITENS),
  }
}
