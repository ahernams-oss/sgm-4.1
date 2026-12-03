import { describe, expect, it } from "vitest";
import { correspondeTipoOs, FILTRO_TIPO_OS_TODOS } from "./filtroTipoOs";

describe("correspondeTipoOs", () => {
  it("libera todas as OS quando o filtro é 'todos'", () => {
    expect(correspondeTipoOs({ cod: 1, descricao: "Corretiva", sigla: "C" }, FILTRO_TIPO_OS_TODOS)).toBe(true);
    expect(correspondeTipoOs(null, FILTRO_TIPO_OS_TODOS)).toBe(true);
  });

  it("filtra pelo código do tipo", () => {
    const preventiva = { cod: 2, descricao: "Preventiva", sigla: "P" };
    expect(correspondeTipoOs(preventiva, "2")).toBe(true);
    expect(correspondeTipoOs(preventiva, "1")).toBe(false);
  });

  it("filtra pela descrição ignorando acentos e maiúsculas", () => {
    const preditiva = { cod: 3, descricao: "Preditiva", sigla: "D" };
    expect(correspondeTipoOs(preditiva, "PREDITIVA")).toBe(true);
    expect(correspondeTipoOs(preditiva, "preditiva")).toBe(true);
    expect(correspondeTipoOs(preditiva, "Corretiva")).toBe(false);
  });

  it("não faz uma OS sem tipo passar em filtro específico", () => {
    expect(correspondeTipoOs(undefined, "1")).toBe(false);
    expect(correspondeTipoOs({ descricao: "" }, "Corretiva")).toBe(false);
  });

  it("mantém Corretiva e Preventiva separadas", () => {
    const corretiva = { cod: 1, descricao: "Corretiva", sigla: "C" };
    expect(correspondeTipoOs(corretiva, "1")).toBe(true);
    expect(correspondeTipoOs(corretiva, "2")).toBe(false);
    expect(correspondeTipoOs(corretiva, "Preventiva")).toBe(false);
  });

  it("reconhece o tipo Serviços eventuais por código e por descrição", () => {
    const eventuais = { cod: 4, descricao: "Serviços eventuais", sigla: "SE" };
    expect(correspondeTipoOs(eventuais, "4")).toBe(true);
    expect(correspondeTipoOs(eventuais, "SERVIÇOS EVENTUAIS")).toBe(true);
    expect(correspondeTipoOs(eventuais, "servicos eventuais")).toBe(true);
    expect(correspondeTipoOs(eventuais, "3")).toBe(false);
    expect(correspondeTipoOs(eventuais, "Preditiva")).toBe(false);
  });
});
