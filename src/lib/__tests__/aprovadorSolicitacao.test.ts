import { describe, expect, it } from "vitest";
import { aprovadorDaSolicitacao } from "@/lib/aprovadorSolicitacao";

describe("aprovadorDaSolicitacao", () => {
  it("usa a aprovação mais recente do histórico", () => {
    expect(aprovadorDaSolicitacao([
      { situacao: "Aguardando aprovação", usuario: "Ana", data: "2026-12-22T08:08:28Z" },
      { situacao: "Aprovada", usuario: "Bruno", data: "2026-12-22T08:08:49Z" },
      { situacao: "Aprovada", usuario: "Carla", data: "2026-12-23T10:00:00Z" },
    ])).toEqual({ nome: "Carla", data: "2026-12-23T10:00:00Z" });
  });
  it("não aponta aprovador sem aprovação registrada", () => {
    expect(aprovadorDaSolicitacao([{ situacao: "Aguardando aprovação", usuario: "Ana", data: "2026-12-22T08:08:28Z" }])).toBeNull();
    expect(aprovadorDaSolicitacao([{ situacao: "Aprovada", usuario: " ", data: "2026-12-22T08:08:28Z" }])).toBeNull();
    expect(aprovadorDaSolicitacao(undefined)).toBeNull();
  });
});
