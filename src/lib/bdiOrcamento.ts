import { primeiroBdiInformado } from "@/lib/bdisContrato";
import { ehEventualOrcamento } from "@/lib/eventuaisOrcamento";
import type { ItemScoOrcamento } from "@/contexts/OrcamentosContext";

export interface ResumoBdiOrcamento {
  percentual: number;
  /** Soma dos itens sobre os quais o BDI incide (serviços eventuais ficam fora, pois já trazem o CITL). */
  base: number;
  valorBdi: number;
  /** Total dos itens (inclusive eventuais) acrescido do BDI. */
  totalComBdi: number;
}

const centavos = (valor: number) => Math.round((Number(valor) || 0) * 100);

/** BDI Material do contrato do cliente (o primeiro contrato, como na O.S.); indefinido quando não informado. */
export function bdiMaterialDoContrato(contratos: unknown): number | undefined {
  const contrato = Array.isArray(contratos) ? contratos[0] : undefined;
  return primeiroBdiInformado([(contrato as { bdiMaterial?: unknown } | undefined)?.bdiMaterial]);
}

export function resumoBdiOrcamento(
  itensSco: ItemScoOrcamento[],
  itensMateriais: { valorTotal: number }[],
  contratos: unknown,
): ResumoBdiOrcamento | undefined {
  const percentual = bdiMaterialDoContrato(contratos);
  if (percentual === undefined) return undefined;
  let base = 0;
  let fora = 0;
  for (const item of itensSco || []) {
    if (ehEventualOrcamento(item)) fora += centavos(item.valorTotal);
    else base += centavos(item.valorTotal);
  }
  for (const item of itensMateriais || []) base += centavos(item.valorTotal);
  const bdi = Math.round((base * percentual) / 100);
  return { percentual, base: base / 100, valorBdi: bdi / 100, totalComBdi: (base + fora + bdi) / 100 };
}

export const formatarPercentualBdi = (percentual: number) =>
  `${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
