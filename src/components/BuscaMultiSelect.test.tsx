// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BuscaMultiSelect from "./BuscaMultiSelect";

vi.stubGlobal("ResizeObserver", class {
  observe() {}
  unobserve() {}
  disconnect() {}
});
Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: vi.fn(), configurable: true });

const opcoes = [
  { id: "", descricao: "Todos os clientes acessíveis" },
  { id: "jb", descricao: "10 — Jardim Botânico" },
  { id: "mgi", descricao: "56 — Ministério da Gestão e da Inovação" },
];

afterEach(cleanup);

describe("BuscaMultiSelect", () => {
  it("mantém a lista aberta ao marcar dois clientes e permite voltar para todos", async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    function Exemplo() {
      const [valores, setValores] = useState<string[]>([]);
      return <BuscaMultiSelect label="Clientes para gerar e filtrar" values={valores} options={opcoes} onValuesChange={ids => { aoMudar(ids); setValores(ids); }} />;
    }
    render(<Exemplo />);

    await usuario.click(screen.getByRole("combobox", { name: "Clientes para gerar e filtrar" }));
    await usuario.click(screen.getByRole("option", { name: "10 — Jardim Botânico" }));
    await usuario.click(screen.getByRole("option", { name: "56 — Ministério da Gestão e da Inovação" }));

    expect(aoMudar).toHaveBeenLastCalledWith(["jb", "mgi"]);
    expect(screen.getByRole("option", { name: "56 — Ministério da Gestão e da Inovação" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Clientes para gerar e filtrar" }).textContent).toContain("2 clientes selecionados");

    await usuario.click(screen.getByRole("option", { name: "Todos os clientes acessíveis" }));
    expect(aoMudar).toHaveBeenLastCalledWith([]);
  });
});
