CREATE OR REPLACE FUNCTION public.sgm_normalizar_busca_material(_texto text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT lower(translate(coalesce(_texto,''), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')); $$;
CREATE OR REPLACE FUNCTION public.sgm_buscar_materiais_requisicao(_busca text DEFAULT '', _grupo text DEFAULT '', _offset integer DEFAULT 0) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
WITH termos AS (SELECT termo,regexp_replace(termo,'[^a-z0-9]','','g') compacto FROM regexp_split_to_table(trim(public.sgm_normalizar_busca_material(_busca)), '\s+') termo WHERE termo <> ''),
catalogo AS (
 SELECT m.id,coalesce(m.codigo,'') codigo,coalesce(m.descricao,'') descricao,coalesce(m.nome_pratico,'') nome_pratico,coalesce(m.unidade_medida,'') unidade_medida,coalesce(m.categoria_id,'') categoria_id,coalesce(m.fabricante_id,'') fabricante_id,
 concat_ws('.',g.codigo,s.codigo,c.codigo,m.codigo) codigo_composto,
 coalesce(g.codigo,s.codigo,c.codigo,'') grupo_codigo
 FROM public.materiais_servicos m LEFT JOIN public.categorias_compras_classes c ON c.id::text=m.categoria_id LEFT JOIN public.categorias_compras_subgrupos s ON s.id::text=c.sub_grupo_id LEFT JOIN public.categorias_compras_grupos g ON g.id::text=s.grupo_id
), filtrados AS MATERIALIZED (
 SELECT * FROM catalogo k WHERE (coalesce(_grupo,'')='' OR k.grupo_codigo=_grupo) AND NOT EXISTS (
 SELECT 1 FROM termos t WHERE strpos(public.sgm_normalizar_busca_material(k.codigo_composto || ' - ' || k.descricao || ' ' || k.nome_pratico),t.termo)=0 AND (t.compacto='' OR strpos(regexp_replace(public.sgm_normalizar_busca_material(k.codigo_composto || ' - ' || k.descricao || ' ' || k.nome_pratico),'[^a-z0-9]','','g'),t.compacto)=0))
), pagina AS (SELECT * FROM filtrados ORDER BY codigo,id LIMIT 25 OFFSET greatest(coalesce(_offset,0),0))
SELECT jsonb_build_object('total',(SELECT count(*) FROM filtrados),'itens',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.codigo,p.id) FROM pagina p),'[]'::jsonb)); $$;
REVOKE ALL ON FUNCTION public.sgm_buscar_materiais_requisicao(text,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_buscar_materiais_requisicao(text,text,integer) TO authenticated,service_role;
CREATE INDEX IF NOT EXISTS idx_materiais_requisicao_codigo ON public.materiais_servicos(codigo,id);
CREATE INDEX IF NOT EXISTS idx_materiais_requisicao_categoria ON public.materiais_servicos(categoria_id);