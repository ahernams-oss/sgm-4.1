// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProcessosSeletivos from "@/pages/ProcessosSeletivos";

const estado = vi.hoisted(() => ({ cpfs: [] as { cpf: string }[], navigate: vi.fn() }));
vi.mock("@/lib/router-compat", () => ({
  useNavigate: () => estado.navigate,
  Link: ({ to, children, ...props }: { to: string; children: import("react").ReactNode }) => <a href={to} {...props}>{children}</a>,
}));
vi.mock("@/components/ProcessoSeletivoKPIs", () => ({ default: () => null }));
vi.mock("@/contexts/RequisicaoContext", () => ({
  useRequisicoes: () => ({ requisicoes: [{ id: "rp", numero: 45, cargoNome: "Técnico", unidade: "Unidade teste" }] }),
}));
vi.mock("@/contexts/ProcessoSeletivoContext", () => ({
  useProcessoSeletivo: () => ({ processos: [{
    id: "ps", numero: 14, requisicaoId: "rp", dataCriacao: "16/12/2026",
    candidatos: [{ id: "c", nome: "Candidato teste", cpf: "12345678901", portalEnviadoEm: "2026-12-16" }],
  }] }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ in: async () => ({ data: estado.cpfs, error: null }) }) }) },
}));

afterEach(cleanup);
function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ProcessosSeletivos /></QueryClientProvider>);
  return client;
}

describe("indicador na lista de processos", () => {
  it("vincula o cartão à RP correta sem abrir o processo ao clicar no link", () => {
    estado.navigate.mockClear();
    const client = abrir();
    const link = screen.getByRole("link", { name: "RP 45" });
    expect(link.getAttribute("href")).toBe("/requisicao-pessoal?busca=RP-45");
    fireEvent.click(link);
    expect(estado.navigate).not.toHaveBeenCalled();
    client.clear();
  });
  it("exibe ícone identificado com o candidato após a atividade do portal", async () => {
    estado.cpfs = [{ cpf: "12345678901" }];
    const client = abrir();
    const icon = await screen.findByRole("button", { name: "Documentação iniciada: Candidato teste" });
    expect(icon.querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Abrir →" })).toBeDefined();
    client.clear();
  });
  it("não sinaliza início quando somente o link foi enviado", async () => {
    estado.cpfs = [];
    const client = abrir();
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByRole("button", { name: "Documentação iniciada: Candidato teste" })).toBeNull();
    client.clear();
  });
});