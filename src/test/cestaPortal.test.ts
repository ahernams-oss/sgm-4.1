import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cartoesSelecionadosPortal } from "@/lib/cestaPortal";
import { listarCartoesPortal } from "@/lib/cestaPortal.server";

describe("cartões no Portal de RH", () => {
  it("envia somente selecionados no filtro em todas as páginas, sem exigir telefone", () => {
    const cartoes = Array.from({ length: 45 }, (_, i) => ({ id: String(i), telefone: "" }));
    expect(cartoesSelecionadosPortal(cartoes, new Set(["0", "24", "44", "fora-do-filtro"])).map(c => c.id)).toEqual(["0", "24", "44"]);
  });
  it("não inclui cartões não selecionados", () => {
    expect(cartoesSelecionadosPortal([{ id: "1" }], new Set())).toEqual([]);
  });
  it("exige identificação do funcionário", async () => {
    await expect(listarCartoesPortal({} as SupabaseClient, "")).rejects.toThrow("não identificado");
  });
  it("consulta exclusivamente o funcionário autenticado e somente cartões publicados", async () => {
    const consultas: { tabela: string; select: string; filtros: [string, unknown][] }[] = [];
    const db = { from: (tabela: string) => {
      const consulta = { tabela, select: "", filtros: [] as [string, unknown][] };
      consultas.push(consulta);
      const builder = {
        select: (campos: string) => { consulta.select = campos; return builder; },
        eq: (campo: string, valor: unknown) => { consulta.filtros.push([campo, valor]); return builder; },
        order: () => builder,
        limit: async () => ({ data: [{ id: "cartao", campanha: "Natal 2026", codigo: "codigo", controle: 24, data_retirada: "2026-12-16", hora_retirada: "08:00:00", local_retirada: "Sede", retirado_em: null, cestas_natal_portal: [{ enviado_em: "2026-12-13" }] }], error: null }),
        maybeSingle: async () => ({ data: { nome: "Funcionário", cpf: "cpf", cliente_id: null }, error: null }),
      };
      return builder;
    } } as unknown as SupabaseClient;
    const cartoes = await listarCartoesPortal(db, "funcionario-da-sessao");
    const consulta = consultas.find(c => c.tabela === "cestas_natal");
    expect(consulta?.filtros).toEqual([["funcionario_id", "funcionario-da-sessao"]]);
    expect(consulta?.select).toContain("cestas_natal_portal!inner(enviado_em)");
    expect(cartoes[0]).toMatchObject({ nome: "Funcionário", dataRetirada: "16/12/2026 às 08:00", localRetirada: "Sede" });
  });
  it("falha de consulta não é tratada como lista vazia", async () => {
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: new Error("sem acesso") }) }) }) }) } as unknown as SupabaseClient;
    await expect(listarCartoesPortal(db, "funcionario")).rejects.toThrow("não encontrado");
  });
});