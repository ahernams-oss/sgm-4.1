import type { OpcaoBuscaSelect } from "@/components/BuscaSelect";

interface ClienteBuscaFaturamento {
  id: string;
  tipo?: string;
  codigo?: number;
  nome: string;
  nomeFantasia?: string;
  cnpj?: string;
}

export function opcoesClientesFaturamentoLote(clientes: ClienteBuscaFaturamento[]): OpcaoBuscaSelect[] {
  return [
    { id: "all", descricao: "Todos os Clientes" },
    ...clientes
      .filter(cliente => (cliente.tipo || "Cliente") === "Cliente")
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map(cliente => ({
        id: cliente.id,
        descricao: `${cliente.codigo != null ? `${cliente.codigo} — ` : ""}${cliente.nome}`,
        textoBusca: `${cliente.nomeFantasia ?? ""} ${cliente.cnpj ?? ""}`,
      })),
  ];
}