import { centavosDesconto } from "@/lib/valorTotalOs";
import { primeiroBdiInformado } from "@/lib/bdisContrato";

/** Item da tabela do contrato previsto em uma atividade do plano (mesmo formato dos itens da O.S.). */
export interface ItemPlano {
  id: string; codigo: string; descricao: string; unidade: string;
  valorUnitario: number; quantidade: number;
}

/** Item gravado na execução: preço congelado, quantidade prevista e quantidade executada. */
export interface ItemExecutado extends ItemPlano {
  quantidadeExecutada: number; valorTotal: number;
}

export interface ResumoItensPlano { itens: number; bdi: number; valorBdi: number; total: number }

const centavos = (valor: number) => Math.round(valor * 100);

/** Quantidade digitada (aceita vírgula); vazia, inválida ou negativa vale zero. */
export function quantidadeDigitada(texto: unknown): number {
  const numero = Number(String(texto ?? "").trim().replace(",", "."));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

/** Valor da linha, arredondado em centavos como na O.S. */
export function valorItem(valorUnitario: number, quantidade: number): number {
  return centavos((Number(valorUnitario) || 0) * (Number(quantidade) || 0)) / 100;
}

/** Soma dos itens, BDI do contrato e total, calculados em centavos inteiros; o BDI/desconto arredonda como na O.S. (meio centavo exato fica no centavo par). */
export function resumoItensPlano(
  itens: Array<{ valorUnitario: number; quantidade: number }> | null | undefined,
  bdi: unknown,
): ResumoItensPlano {
  const soma = (itens ?? []).reduce((s, i) => s + centavos(valorItem(i.valorUnitario, i.quantidade)), 0);
  const percentual = primeiroBdiInformado([bdi]) ?? 0;
  const valorBdi = Math.round(centavosDesconto(soma * percentual / 10000) * 100);
  return { itens: soma / 100, bdi: percentual, valorBdi: valorBdi / 100, total: (soma + valorBdi) / 100 };
}

/** Contrato do cliente indicado no plano pelo número; sem correspondência, o primeiro (mesma regra da O.S.). */
export function contratoDoPlano<T extends { numero?: string | null }>(
  contratos: T[] | null | undefined, numero: string | null | undefined,
): T | undefined {
  const lista = contratos ?? [];
  const alvo = (numero ?? "").trim();
  return (alvo ? lista.find((c) => (c?.numero ?? "").trim() === alvo) : undefined) ?? lista[0];
}

/** Mês e ano da tabela de preços configurada no contrato; nulo quando o contrato não tem tabela. */
export function tabelaDoContrato(
  contrato: { mesSco?: unknown; anoSco?: unknown } | null | undefined,
): { mes: number; ano: number } | null {
  const mes = Number(contrato?.mesSco);
  const ano = Number(contrato?.anoSco);
  return mes >= 1 && mes <= 12 && ano > 0 ? { mes, ano } : null;
}

/** Itens da execução: cada item previsto com a quantidade executada informada (sem informação, zero). */
export function itensExecutados(itens: ItemPlano[] | null | undefined, quantidades: Record<string, unknown>): ItemExecutado[] {
  return (itens ?? []).map((item) => {
    const quantidadeExecutada = quantidadeDigitada(quantidades[item.id]);
    return { ...item, quantidadeExecutada, valorTotal: valorItem(item.valorUnitario, quantidadeExecutada) };
  });
}
