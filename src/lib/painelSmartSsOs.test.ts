import { describe, it, expect } from "vitest";
import { agruparCartoesPainel, INTERVALO_ATUALIZACAO_PAINEL_MS, etapaPainel, resumirPainel, filtrarPainel, type RegistroPainel } from "./painelSmartSsOs";
import { temPermissaoNoModulo } from "./permissoes";
const item = (origem: "SS" | "OS", situacao: string, numero = 1): RegistroPainel => ({ id: `${origem}${numero}`, origem, situacao, numero, descricao: "Inspeção elétrica", local: "Palácio", pavimento: "Térreo", setor: "Sala", prioridade: "Normal", data: "2026-12-06" });
describe("Painel SMART somente acompanhamento", () => {
  it("separa cartões por origem e status sem perder etapas desconhecidas", () => {
    const dados = [item("SS", "Aprovada"), item("OS", "Executada", 2), item("SS", "Aprovada", 3), item("OS", "Etapa futura", 4)];
    expect(agruparCartoesPainel(dados, "SS").map(g => [g.etapa, g.registros.map(r => r.numero)])).toEqual([["Aprovada", [1, 3]]]);
    expect(agruparCartoesPainel(dados, "OS").map(g => [g.etapa, g.registros.map(r => r.numero)])).toEqual([["Executada", [2]], ["Etapa futura", [4]]]);
    expect(agruparCartoesPainel([], "OS")).toEqual([]);
  });
  it("atualiza automaticamente a cada 500 segundos", () => {
    expect(INTERVALO_ATUALIZACAO_PAINEL_MS).toBe(500 * 1000);
  });
  it("exige perfil inclusive para Diretor Geral e não reutiliza dashboard", () => {
    expect(temPermissaoNoModulo(true, {}, "painel_smart_ssos", "Diretor Geral Lasant")).toBe(false);
    expect(temPermissaoNoModulo(false, { dashboard_ssos: true }, "painel_smart_ssos")).toBe(false);
    expect(temPermissaoNoModulo(true, { "painel_smart_ssos.visualizar": true }, "painel_smart_ssos")).toBe(true);
  });
  it("separa SS e OS e preserva todas as etapas sem perda de totais", () => {
    const dados = [item("OS", "Aberta"), item("OS", "Executada", 2), item("OS", "Etapa futura", 3), item("SS", "Concluída")];
    expect(resumirPainel(dados, "OS").reduce((s, e) => s + e.total, 0)).toBe(3);
    expect(resumirPainel(dados, "SS").find(e => e.etapa === "Concluída")?.total).toBe(1);
    expect(resumirPainel(dados, "OS").find(e => e.etapa === "Em execução")?.total).toBe(0);
  });
  it("mostra a etapa salva sem inventar execução e combina filtros", () => {
    expect(etapaPainel(item("OS", "Aberta"))).toBe("Aberta");
    expect(etapaPainel(item("OS", "Em Execução"))).toBe("Em execução");
    expect(filtrarPainel([item("SS", "Aprovada"), item("OS", "Executada")], "OS", "Executada", "inspecao")).toHaveLength(1);
    expect(filtrarPainel([item("OS", "Executada")], "OS", "Aberta", "")).toHaveLength(0);
  });
});