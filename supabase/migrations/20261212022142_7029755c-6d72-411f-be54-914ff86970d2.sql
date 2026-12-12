CREATE OR REPLACE FUNCTION public.sgm_buscar_materiais_requisicao(_busca text DEFAULT ''::text, _grupo text DEFAULT ''::text, _offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
BEGIN
 IF trim(coalesce(_busca,'')) = '' AND coalesce(_grupo,'') = '' THEN
  RETURN (WITH pagina AS (SELECT id,coalesce(codigo,'') codigo,coalesce(descricao,'') descricao,coalesce(nome_pratico,'') nome_pratico,coalesce(unidade_medida,'') unidade_medida,coalesce(categoria_id,'') categoria_id,coalesce(fabricante_id,'') fabricante_id FROM public.materiais_servicos ORDER BY codigo,id LIMIT 100 OFFSET greatest(coalesce(_offset,0),0)) SELECT jsonb_build_object('total',(SELECT count(*) FROM public.materiais_servicos),'itens',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.codigo,p.id) FROM pagina p),'[]'::jsonb)));
 END IF;
 RETURN (WITH termos AS MATERIALIZED (SELECT termo,regexp_replace(termo,'[^a-z0-9]','','g') compacto FROM regexp_split_to_table(trim(public.sgm_normalizar_busca_material(_busca)), '\s+') termo WHERE termo <> ''),
 catalogo AS MATERIALIZED (
 SELECT m.id,coalesce(m.codigo,'') codigo,coalesce(m.descricao,'') descricao,coalesce(m.nome_pratico,'') nome_pratico,coalesce(m.unidade_medida,'') unidade_medida,coalesce(m.categoria_id,'') categoria_id,coalesce(m.fabricante_id,'') fabricante_id,
 lower(translate(concat_ws('.',g.codigo,s.codigo,c.codigo,m.codigo) || ' - ' || coalesce(m.descricao,'') || ' ' || coalesce(m.nome_pratico,''), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')) texto
 FROM public.materiais_servicos m LEFT JOIN public.categorias_compras_classes c ON c.id::text=m.categoria_id LEFT JOIN public.categorias_compras_subgrupos s ON s.id::text=c.sub_grupo_id LEFT JOIN public.categorias_compras_grupos g ON g.id::text=s.grupo_id
 WHERE coalesce(_grupo,'')='' OR coalesce(g.codigo,s.codigo,c.codigo,'')=_grupo
 ), normalizados AS MATERIALIZED (SELECT *,regexp_replace(texto,'[^a-z0-9]','','g') texto_compacto FROM catalogo),
 filtrados AS MATERIALIZED (SELECT id,codigo,descricao,nome_pratico,unidade_medida,categoria_id,fabricante_id FROM normalizados k WHERE NOT EXISTS (SELECT 1 FROM termos t WHERE strpos(k.texto,t.termo)=0 AND (t.compacto='' OR strpos(k.texto_compacto,t.compacto)=0))),
 pagina AS (SELECT * FROM filtrados ORDER BY codigo,id LIMIT 100 OFFSET greatest(coalesce(_offset,0),0))
 SELECT jsonb_build_object('total',(SELECT count(*) FROM filtrados),'itens',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.codigo,p.id) FROM pagina p),'[]'::jsonb)));
END; $function$