// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MaterialRequisicaoLista from "./MaterialRequisicaoLista";

const { buscar } = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/materiaisRequisicao.functions", () => ({ buscarMateriaisRequisicao: buscar }));
afterEach(() => { cleanup(); buscar.mockReset(); });
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
Element.prototype.scrollIntoView = vi.fn();

describe("lista escalonada de materiais", () => {
  it("mostra cinco, antecipa na página 19 e 39, reutiliza ao voltar e reinicia a pesquisa", async () => {
    buscar.mockImplementation(async ({ data }: { data: { busca: string; offset: number } }) => ({
      total: data.busca ? 3 : 300,
      itens: Array.from({ length: data.busca ? 3 : 100 }, (_, i) => ({
        id: String(data.offset + i), codigo: String(data.offset + i),
        descricao: data.busca ? `Pesquisa ${i}` : `Material ${data.offset + i}`,
        nomePratico: "", unidadeMedida: "UN", categoriaId: "", fabricanteId: "",
      })),
    }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MaterialRequisicaoLista grupo="" value="" codigoComposto={m => m.codigo} onSelect={() => {}} /></QueryClientProvider>);
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(5));
    expect(buscar.mock.calls.map(c => c[0].data.offset)).toEqual([0]);
    const proxima = screen.getByRole("button", { name: "Próxima", exact: true });
    for (let pagina = 2; pagina <= 19; pagina++) {
      fireEvent.click(proxima);
      await waitFor(() => expect(screen.getByText(`300 itens · página ${pagina} de 60`)).toBeTruthy());
    }
    await waitFor(() => expect(buscar.mock.calls.map(c => c[0].data.offset)).toEqual([0, 100]));
    await waitFor(() => expect(screen.getByText("200 itens carregados")).toBeTruthy());
    for (let pagina = 20; pagina <= 39; pagina++) {
      fireEvent.click(proxima);
      await waitFor(() => expect(screen.getByText(`300 itens · página ${pagina} de 60`)).toBeTruthy());
    }
    await waitFor(() => expect(screen.getByText("300 itens carregados")).toBeTruthy());
    expect(buscar.mock.calls.map(c => c[0].data.offset)).toEqual([0, 100, 200]);
    fireEvent.click(screen.getByRole("button", { name: "Anterior", exact: true }));
    expect(buscar).toHaveBeenCalledTimes(3);
    fireEvent.change(screen.getByPlaceholderText("Buscar material/serviço..."), { target: { value: "parafuso" } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(3));
    expect(buscar.mock.calls[3]?.[0].data).toEqual({ busca: "parafuso", grupo: "", offset: 0 });
    expect(screen.getByText("3 itens · página 1 de 1")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Buscar material/serviço..."), { target: { value: " PARÁFUSO  " } });
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(buscar).toHaveBeenCalledTimes(4);
    client.clear();
  });
});
