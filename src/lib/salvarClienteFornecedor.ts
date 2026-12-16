import { toast } from "sonner";
import type { Cliente } from "@/contexts/ClientesContext";

interface SalvarClienteFornecedorOptions {
  id: string | null;
  dados: Omit<Cliente, "id">;
  addCliente: (dados: Omit<Cliente, "id">) => Promise<boolean>;
  updateCliente: (id: string, dados: Partial<Omit<Cliente, "id">>) => Promise<boolean>;
  aoSalvar: () => void;
}

/** Só confirma e limpa o formulário depois que o banco confirmar a gravação. */
export async function salvarClienteFornecedor({
  id,
  dados,
  addCliente,
  updateCliente,
  aoSalvar,
}: SalvarClienteFornecedorOptions): Promise<boolean> {
  const salvo = id ? await updateCliente(id, dados) : await addCliente(dados);
  if (!salvo) return false;

  toast.success(`${dados.tipo} ${id ? "atualizado" : "cadastrado"} com sucesso!`);
  aoSalvar();
  return true;
}
