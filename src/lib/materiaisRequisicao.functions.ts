import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { buscaMateriaisSchema, blocoMateriaisSchema, materialDaConsulta } from "./materiaisRequisicao";

const sessaoMateriais = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export const buscarMateriaisRequisicao = createServerFn({ method: "POST" })
  .middleware([sessaoMateriais, requireSupabaseAuth])
  .inputValidator(input => buscaMateriaisSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: resultado, error } = await context.supabase.rpc("sgm_buscar_materiais_requisicao", {
      _busca: data.busca, _grupo: data.grupo, _offset: data.offset,
    });
    if (error) throw new Error("Não foi possível carregar os materiais. Tente novamente.");
    const bloco = blocoMateriaisSchema.parse(resultado);
    return { total: bloco.total, itens: bloco.itens.map(materialDaConsulta) };
  });

export const detalhesMateriaisRequisicao = createServerFn({ method: "POST" })
  .middleware([sessaoMateriais, requireSupabaseAuth])
  .inputValidator(input => z.object({ ids: z.array(z.string().uuid()).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    if (!data.ids.length) return [];
    const { data: rows, error } = await context.supabase.from("materiais_servicos")
      .select("id,codigo,descricao,nome_pratico,unidade_medida,categoria_id,fabricante_id").in("id", data.ids);
    if (error) throw new Error("Não foi possível recuperar os materiais da requisição.");
    return (rows ?? []).map(m => materialDaConsulta({ ...m, codigo: m.codigo ?? "", descricao: m.descricao ?? "",
      nome_pratico: m.nome_pratico ?? "", unidade_medida: m.unidade_medida ?? "", categoria_id: m.categoria_id ?? "", fabricante_id: m.fabricante_id ?? "" }));
  });