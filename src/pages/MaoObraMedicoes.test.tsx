// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Cliente, Contrato } from "@/contexts/ClientesContext";
import MaoObraMedicoesPage from "./MaoObraMedicoes";

afterEach(cleanup);
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });

const contrato = { id: "ct-1", numero: "10/2026", descricao: "Manutenção predial", dataInicio: "2026-01-01", dataFim: "2026-12-31" } as Contrato;
const clientes = [
  { id: "cl-1", codigo: 56, tipo: "Cliente", nome: "Cliente Teste", nomeFantasia: "Teste", cnpj: "12.345.678/0001-90", contratos: [contrato], locais: [] },
  { id: "cl-2", codigo: 57, tipo: "Cliente", nome: "Outro Cliente", nomeFantasia: "Outro", cnpj: "98.765.432/0001-10", contratos: [{ ...contrato, id: "ct-2", numero: "11/2026" }], locais: [] },
] as Cliente[];

vi.mock("@/contexts/ClientesContext", () => ({ useClientes: () => ({ clientes }) }));
vi.mock("@tanstack/react-query", () => ({ useIsFetching: () => 0 }));
vi.mock("@/components/contratos/MaoObraMedicoes", () => ({
  default: ({ cliente, contrato: selecionado, prefixoPermissao }: { cliente: Cliente; contrato: Contrato; prefixoPermissao: string }) => (
    <div data-testid="modulo-mao-obra">{prefixoPermissao}:{cliente.id}:{selecionado.id}</div>
  ),
}));

describe("Submenu Mão de Obra e Medições", () => {
  it("abre o contrato escolhido sem usar o cadastro de clientes e com a permissão própria do submenu", async () => {
    render(<MaoObraMedicoesPage />);
    await userEvent.click(screen.getByRole("combobox", { name: "Cliente" }));
    await userEvent.click(await screen.findByText("56 — Cliente Teste"));
    await userEvent.click(screen.getByRole("combobox", { name: "Contrato" }));
    await userEvent.click(await screen.findByText("10/2026 — Manutenção predial"));
    expect(screen.getByTestId("modulo-mao-obra").textContent).toBe("os_mao_obra:cl-1:ct-1");
    expect(screen.queryByRole("link", { name: /cadastro de clientes/i })).toBeNull();
  });

  it("limpa o contrato ao trocar de cliente", async () => {
    render(<MaoObraMedicoesPage />);
    await userEvent.click(screen.getByRole("combobox", { name: "Cliente" }));
    await userEvent.click(await screen.findByText("56 — Cliente Teste"));
    await userEvent.click(screen.getByRole("combobox", { name: "Contrato" }));
    await userEvent.click(await screen.findByText("10/2026 — Manutenção predial"));
    await userEvent.click(screen.getByRole("combobox", { name: "Cliente" }));
    await userEvent.click(await screen.findByText("57 — Outro Cliente"));
    expect(screen.queryByTestId("modulo-mao-obra")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Contrato" }).textContent).toContain("Selecione o contrato");
  });
});
