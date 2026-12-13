import { describe, expect, it } from "vitest";
import { codigoDoQr, formatarRetiradaKit, horarioRetiradaKitValido, conteudoQrCesta, diaBrasiliaCesta, validadeQrCesta, novosFuncionariosCesta, pendentesCestaPorCliente, clienteCestaSelecionado } from "@/lib/cestaNatal";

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
    expect(novosFuncionariosCesta(funcionarios, [], []).map(f => f.id)).toEqual(["a", "b", "d"]);
  });
  it("gera novos ativos de vários clientes selecionados, sem incluir os demais", () => {
    const lista = [...funcionarios, { id: "e", status: "Ativo", clienteId: "cliente3" }];
    expect(novosFuncionariosCesta(lista, [{ funcionario_id: "d" }], ["cliente1", "cliente2"]).map(f => f.id)).toEqual(["a", "b"]);
  });
  it("filtra somente os clientes marcados e mantém todos quando a seleção está vazia", () => {
    expect(clienteCestaSelecionado("cliente1", ["cliente1", "cliente2"])).toBe(true);
    expect(clienteCestaSelecionado("cliente2", ["cliente1", "cliente2"])).toBe(true);
    expect(clienteCestaSelecionado("cliente3", ["cliente1", "cliente2"])).toBe(false);
    expect(clienteCestaSelecionado(undefined, ["cliente1", "cliente2"])).toBe(false);
    expect(clienteCestaSelecionado(undefined, [])).toBe(true);
  });
  it("renova somente pendentes do cliente, preservando retiradas", () => {
    const linhas = [{ id: "1", funcionario_id: "a", retirado_em: null }, { id: "2", funcionario_id: "b", retirado_em: null }, { id: "3", funcionario_id: "d", retirado_em: "2026-12-07" }];
    expect(pendentesCestaPorCliente(linhas, new Map(funcionarios.map(f => [f.id, f])), "cliente1").map(l => l.id)).toEqual(["1"]);
    expect(pendentesCestaPorCliente(linhas, new Map(funcionarios.map(f => [f.id, f])), ["cliente1", "cliente2"]).map(l => l.id)).toEqual(["1", "2"]);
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

 describe("Data e horário do kit", () => {
  it("combina a data e hora informadas sem deslocar o dia", () => {
    expect(formatarRetiradaKit("2026-12-14", "08:30:00")).toBe("14/12/2026 às 08:30");
    expect(formatarRetiradaKit("2026-12-14", "00:00:00")).toBe("14/12/2026 às 00:00");
  });
  it("preserva cartões antigos sem inventar horário", () => {
    expect(formatarRetiradaKit("2026-12-14", null)).toBe("14/12/2026");
    expect(formatarRetiradaKit(null)).toBe("—");
  });
  it("exige horário válido para geração", () => {
    expect(horarioRetiradaKitValido("08:30")).toBe(true);
    expect(horarioRetiradaKitValido("23:59")).toBe(true);
    for (const hora of ["", "24:00", "12:60", "8:30"]) expect(horarioRetiradaKitValido(hora)).toBe(false);
  });
});

describe("PDF dos cartões da cesta", () => {
  const cartoes = [1, 2, 3].map(n => ({
    codigo: `${n}`.padStart(32, "0"), controle: n, nome: `Colaborador ${n}`, cpf: "123", local: "SEDE",
    localRetirada: "SEDE", dataRetirada: "16/12/2026 às 08:00",
  }));
  it("cria uma página para cada cartão", async () => {
    const { criarPdfCartoesCesta } = await import("@/lib/cestaNatal");
    const pdf = await criarPdfCartoesCesta(cartoes, "Natal 2026");
    expect(pdf.getNumberOfPages()).toBe(3);
  });
  it("mantém um único cartão em uma única página", async () => {
    const { criarPdfCartoesCesta } = await import("@/lib/cestaNatal");
    const pdf = await criarPdfCartoesCesta([cartoes[0]!], "Natal 2026", null, true);
    expect(pdf.getNumberOfPages()).toBe(1);
  });
  it("grava o PDF comprimido, sem perder qualidade", async () => {
    const { criarPdfCartoesCesta } = await import("@/lib/cestaNatal");
    const pdf = await criarPdfCartoesCesta(cartoes, "Natal 2026");
    const bytes = (pdf.output("arraybuffer") as ArrayBuffer).byteLength;
    // Três cartões sem compressão passam de 1,5 MB; comprimidos ficam abaixo de 150 KB.
    expect(bytes).toBeLessThan(150_000);
  });
});
