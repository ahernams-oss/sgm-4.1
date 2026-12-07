import { it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { lerPainelSmart } from "./painelSmartSsOs.server";

it("carrega além de mil linhas, filtrando o cliente em cada página e sem selecionar fotos", async () => {
  const chamadas: { tabela: string; cliente: string; inicio: number; colunas: string }[] = [];
  const db = { from(tabela: string) {
    let colunas = "", cliente = "";
    const builder = {
      select(c: string) { colunas = c; return builder; },
      eq(c: string, valor: string) { expect(c).toBe("cliente_id"); cliente = valor; return builder; },
      order() { return builder; },
      async range(inicio: number) {
        chamadas.push({ tabela, cliente, inicio, colunas });
        return { data: Array.from({ length: tabela === "ordens_servico" ? (inicio === 0 ? 1000 : 1) : 0 }, (_, i) => ({ id: `${inicio + i}`, numero: i, situacao: "Aberta", created_at: "2026-12-06" })), error: null };
      },
    };
    return builder;
  } } as unknown as SupabaseClient<Database>;
  expect(await lerPainelSmart(db, "cliente-selecionado")).toHaveLength(1001);
  expect(chamadas.filter(c => c.tabela === "ordens_servico").map(c => c.inicio)).toEqual([0, 1000]);
  expect(chamadas.every(c => c.cliente === "cliente-selecionado" && !c.colunas.includes("fotos"))).toBe(true);
});