import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { salvarClienteFornecedor } from "../salvarClienteFornecedor";
import type { Cliente } from "@/contexts/ClientesContext";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const dados = { tipo: "Fornecedor", nome: "Fornecedor teste" } as Omit<Cliente, "id">;

beforeEach(() => vi.clearAllMocks());

describe("salvarClienteFornecedor", () => {
  it("não mostra sucesso nem limpa o formulário quando o cadastro falha", async () => {
    const aoSalvar = vi.fn();
    const salvo = await salvarClienteFornecedor({
      id: null,
      dados,
      addCliente: vi.fn().mockResolvedValue(false),
      updateCliente: vi.fn(),
      aoSalvar,
    });

    expect(salvo).toBe(false);
    expect(toast.success).not.toHaveBeenCalled();
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it("não mostra sucesso nem limpa o formulário quando a edição falha", async () => {
    const aoSalvar = vi.fn();
    const salvo = await salvarClienteFornecedor({
      id: "fornecedor-1",
      dados,
      addCliente: vi.fn(),
      updateCliente: vi.fn().mockResolvedValue(false),
      aoSalvar,
    });

    expect(salvo).toBe(false);
    expect(toast.success).not.toHaveBeenCalled();
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it("mostra sucesso e limpa o formulário somente após a gravação", async () => {
    const aoSalvar = vi.fn();
    const salvo = await salvarClienteFornecedor({
      id: null,
      dados,
      addCliente: vi.fn().mockResolvedValue(true),
      updateCliente: vi.fn(),
      aoSalvar,
    });

    expect(salvo).toBe(true);
    expect(toast.success).toHaveBeenCalledWith("Fornecedor cadastrado com sucesso!");
    expect(aoSalvar).toHaveBeenCalledOnce();
  });
});
