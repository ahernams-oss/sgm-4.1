// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProrrogarTituloDialog from "./ProrrogarTituloDialog";
import type { ContaPagar } from "@/contexts/FinanceiroContext";

const mocks = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn(), resultado: vi.fn(), invalidate: vi.fn(), success: vi.fn(), error: vi.fn(), audit: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ update: mocks.update }) } }));
vi.mock("@/lib/auditoria", () => ({ registrarAuditoria: mocks.audit }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("./SupervisorPasswordDialog", () => ({ default: ({ open, onAuthorized }: { open: boolean; onAuthorized: (d: { email: string; justificativa: string }) => Promise<void> }) => open ? <button onClick={() => onAuthorized({ email: "supervisor", justificativa: "Prazo negociado" })}>Autorizar teste</button> : null }));
const conta: ContaPagar = { id: "titulo", descricao: "OC-0001", fornecedor_nome: "Fornecedor", status: "aberta", data_vencimento: "2026-12-17", valor_total: 100, valor_pago: 0, parcela_num: 1, parcela_total: 1, observacao: "Original", pedido_compra_id: "oc" };
beforeEach(() => {
  vi.clearAllMocks();
  const consulta = { eq: mocks.eq, select: () => ({ maybeSingle: mocks.resultado }) };
  mocks.update.mockReturnValue(consulta);
  mocks.eq.mockReturnValue(consulta);
  mocks.resultado.mockResolvedValue({ data: { id: "titulo" }, error: null });
});
afterEach(cleanup);
async function iniciar(podeEditar = true) {
  const fechar = vi.fn();
  render(<ProrrogarTituloDialog conta={conta} podeEditar={podeEditar} onClose={fechar} />);
  fireEvent.change(screen.getByLabelText("Novo vencimento"), { target: { value: "2027-01-10" } });
  await userEvent.click(screen.getByRole("button", { name: "Continuar para autorização" }));
  return fechar;
}
describe("salvamento da prorrogação", () => {
  it("só grava após autorização, com vencimento e histórico, e atualiza a grade", async () => {
    const fechar = await iniciar();
    expect(mocks.update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Autorizar teste" }));
    await waitFor(() => expect(fechar).toHaveBeenCalledOnce());
    expect(mocks.update).toHaveBeenCalledWith({ data_vencimento: "2027-01-10", observacao: expect.stringContaining("Prazo negociado") });
    expect(mocks.eq).toHaveBeenCalledWith("data_vencimento", "2026-12-17");
    expect(mocks.eq).toHaveBeenCalledWith("status", "aberta");
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ["fin_contas_pagar"] });
    expect(mocks.success).toHaveBeenCalledOnce();
  });
  it.each([{ data: null, error: new Error("Recusado") }, { data: null, error: null }])("não confirma gravação recusada ou sem linha retornada", async (resultado) => {
    mocks.resultado.mockResolvedValue(resultado);
    const fechar = await iniciar();
    await userEvent.click(screen.getByRole("button", { name: "Autorizar teste" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
    expect(fechar).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("sem permissão de edição não abre autorização nem salva", async () => {
    await iniciar(false);
    expect(mocks.error).toHaveBeenCalledWith("Você não pode prorrogar este título.");
    expect(screen.queryByRole("button", { name: "Autorizar teste" })).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});