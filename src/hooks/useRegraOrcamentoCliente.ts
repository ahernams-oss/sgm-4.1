import { useCallback } from "react";
import { useClientes } from "@/contexts/ClientesContext";
import { useOsModelos } from "@/contexts/OsModelosContext";

/** Contratos e modelo de O.S. do cliente, que juntos definem como o orçamento da SS calcula desconto e BDI. */
export function useRegraOrcamentoCliente() {
  const { clientes } = useClientes();
  const { modelos } = useOsModelos();
  return useCallback((clienteId?: string | null) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return { contratos: cliente?.contratos, modelo: modelos.find(m => m.id === cliente?.modeloOsId)?.nome };
  }, [clientes, modelos]);
}
