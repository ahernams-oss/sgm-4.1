import { describe, expect, it } from "vitest";
import { codigoDoQr, conteudoQrCesta, diaBrasiliaCesta, validadeQrCesta, novosFuncionariosCesta, pendentesCestaPorCliente } from "@/lib/cestaNatal";

describe("QR da cesta de Natal", () => {
  const cod = "0123456789abcdef0123456789abcdef";
  it("lê o código de um cartão válido", () => { expect(codigoDoQr(conteudoQrCesta(cod))).toBe(cod); });
  it("rejeita QR que não é cartão de cesta", () => { expect(codigoDoQr("LST123")).toBeNull(); expect(codigoDoQr("SGM-CESTA:abc")).toBeNull(); });
});

describe("Campanha por cliente e validade diária", () => {
  const funcionarios = [
    { id: "a", status: "Ativo", clienteId: "cliente1" },
    { id: "b", status: "Ativo", clienteId: "cliente2" },
    { id: "c", status: "Inativo", clienteId: "cliente1" },
    { id: "d", status: "Ativo", clienteId: "cliente1" },
  ];
  it("gera somente novos ativos do cliente selecionado", () => {
    expect(novosFuncionariosCesta(funcionarios, [{ funcionario_id: "d" }], "cliente1").map(f => f.id)).toEqual(["a"]);
  });
  it("sem seleção inclui ativos de todos os clientes carregados", () => {
    expect(novosFuncionariosCesta(funcionarios, [], "").map(f => f.id)).toEqual(["a", "b", "d"]);
  });
  it("renova somente pendentes do cliente, preservando retiradas", () => {
    const linhas = [{ id: "1", funcionario_id: "a", retirado_em: null }, { id: "2", funcionario_id: "b", retirado_em: null }, { id: "3", funcionario_id: "d", retirado_em: "2026-12-07" }];
    expect(pendentesCestaPorCliente(linhas, new Map(funcionarios.map(f => [f.id, f])), "cliente1").map(l => l.id)).toEqual(["1"]);
  });
  it("QR só é válido na data exata de retirada", () => {
    expect(validadeQrCesta("2026-12-14", "2026-12-14")).toBe("valido");
    expect(validadeQrCesta("2026-12-14", "2026-12-13")).toBe("fora_do_dia");
    expect(validadeQrCesta("2026-12-14", "2026-12-15")).toBe("expirado");
    expect(validadeQrCesta(null, "2026-12-14")).toBe("sem_data");
  });
  it("vale de meia-noite a meia-noite de Brasília, não UTC", () => {
    expect(diaBrasiliaCesta(new Date("2026-12-14T02:59:59Z"))).toBe("2026-12-13");
    expect(diaBrasiliaCesta(new Date("2026-12-14T03:00:00Z"))).toBe("2026-12-14");
    expect(diaBrasiliaCesta(new Date("2026-12-15T02:59:59Z"))).toBe("2026-12-14");
    expect(diaBrasiliaCesta(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-15");
  });
});
