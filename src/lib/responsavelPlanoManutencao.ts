// Responsável das atividades e execuções do Plano de Manutenção: funcionários vinculados ao cliente do plano.
import type { OpcaoBuscaSelect } from "@/components/BuscaSelect";

interface FuncionarioVinculo { nome: string; clienteId: string; status?: string; dataDemissao?: string }

/**
 * Funcionários em atividade vinculados ao cliente, em ordem alfabética e sem nomes repetidos.
 * O nome já gravado é mantido na lista mesmo que a pessoa tenha saído do cliente, para não apagar registros antigos.
 */
export function responsaveisDoCliente(
  funcionarios: readonly FuncionarioVinculo[],
  clienteId: string | null | undefined,
  atual?: string | null,
): OpcaoBuscaSelect[] {
  const nomes = new Set<string>();
  if (clienteId) {
    for (const f of funcionarios) {
      const nome = f.nome?.trim();
      if (!nome || f.clienteId !== clienteId) continue;
      if (f.status === "Inativo" || f.dataDemissao) continue;
      nomes.add(nome);
    }
  }
  const gravado = atual?.trim();
  if (gravado) nomes.add(gravado);
  return [...nomes]
    .sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }))
    .map(nome => ({ id: nome, descricao: nome }));
}
