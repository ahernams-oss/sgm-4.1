import { describe, expect, it } from "vitest";
import { novasUrgentes, snapshotUrgentes } from "./alertaSonoroSS";

const ss = { id: "ss1", clienteId: "cliente1", prioridade: "Urgente", situacao: "Aprovada" };
describe("aviso sonoro de solicitações urgentes", () => {
  it("não dispara para urgências anteriores à ativação", () => {
    expect(novasUrgentes(null, [ss], "all")).toEqual([]);
  });
  it("dispara para nova solicitação Urgente", () => {
    expect(novasUrgentes(new Map(), [ss], "all")).toEqual([ss]);
  });
  it("dispara quando Normal muda para Urgente, sem repetir em atualizações", () => {
    expect(novasUrgentes(snapshotUrgentes([{ ...ss, prioridade: "Normal" }]), [ss], "all")).toEqual([ss]);
    expect(novasUrgentes(snapshotUrgentes([ss]), [{ ...ss, situacao: "Em execução" }], "all")).toEqual([]);
  });
  it("não dispara para Normal nem Emergencial", () => {
    expect(novasUrgentes(new Map(), ["Normal", "Emergencial"].map(prioridade => ({ ...ss, prioridade })), "all")).toEqual([]);
  });
  it("não dispara para solicitações concluídas ou canceladas", () => {
    expect(novasUrgentes(new Map(), ["Concluída", "Cancelada"].map(situacao => ({ ...ss, situacao })), "all")).toEqual([]);
  });
  it("respeita o cliente acompanhado", () => {
    expect(novasUrgentes(new Map(), [ss], "cliente2")).toEqual([]);
    expect(novasUrgentes(new Map(), [ss], "cliente1")).toEqual([ss]);
  });
});