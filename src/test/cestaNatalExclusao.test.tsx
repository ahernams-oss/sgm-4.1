// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CestaNatal from "@/pages/CestaNatal";

const estado = vi.hoisted(() => ({ excluido: false, permitido: true, excluir: vi.fn(), filtroPendente: vi.fn(), sucesso: vi.fn(), erro: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: estado.sucesso, error: estado.erro, info: vi.fn() } }));
vi.mock("@/contexts/FuncionariosContext", () => ({ useFuncionarios: () => ({ funcionarios: [{ id: "f", nome: "Colaborador teste", clienteId: "cliente" }] }) }));
vi.mock("@/contexts/ClientesContext", () => ({ useClientes: () => ({ clientes: [] }) }));
vi.mock("@/hooks/usePermissao", () => ({ usePermissao: () => ({ isDiretor: false }) }));
vi.mock("@/components/LeitorCodigoDialog", () => ({ default: () => null }));
vi.mock("@/components/BuscaSelect", () => ({ default: () => null }));
vi.mock("@/components/BuscaMultiSelect", () => ({ default: () => null }));
vi.mock("@/lib/cestaWhatsapp.functions", () => ({ enviarCartaoCesta: vi.fn() }));
vi.mock("@/lib/cestaPortal.functions", () => ({ enviarCartoesAoPortal: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ order: () => ({ range: async () => ({ data: estado.excluido ? [] : [{ id: "cartao", funcionario_id: "f", controle: 3658, codigo: "abc", data_retirada: "2026-12-17", retirado_em: null, entregue_por_nome: null }], error: null }) }) }) }),
  delete: () => ({ eq: (_campo: string, id: string) => {
    estado.excluir(id);
    const consulta = { is: (campo: string, valor: null) => { estado.filtroPendente(campo, valor); return consulta; }, select: async () => {
      if (estado.permitido) estado.excluido = true;
      return { data: estado.permitido ? [{ id }] : [], error: null };
    } };
    return consulta;
  } }),
}) } }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function abrir() {
  estado.excluido = false;
  estado.excluir.mockClear(); estado.filtroPendente.mockClear(); estado.sucesso.mockClear(); estado.erro.mockClear();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><CestaNatal /></QueryClientProvider>);
  return client;
}

describe("exclusão de cartão pendente na tela", () => {
  it("exclui somente o cartão escolhido após confirmação, sem exigir Diretor", async () => {
    estado.permitido = true;
    const client = abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Excluir cartão de Colaborador teste" }));
    await vi.waitFor(() => expect(estado.sucesso).toHaveBeenCalledWith("Cartão pendente excluído."));
    expect(window.confirm).toHaveBeenCalled();
    expect(estado.excluir).toHaveBeenCalledWith("cartao");
    expect(estado.filtroPendente).toHaveBeenCalledWith("retirado_em", null);
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Excluir cartão de Colaborador teste" })).toBeNull());
    client.clear();
  });

  it("não confirma sucesso quando nenhum registro é excluído", async () => {
    estado.permitido = false;
    const client = abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Excluir cartão de Colaborador teste" }));
    await vi.waitFor(() => expect(estado.erro).toHaveBeenCalled());
    expect(estado.sucesso).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Excluir cartão de Colaborador teste" })).toBeDefined();
    client.clear();
  });
});