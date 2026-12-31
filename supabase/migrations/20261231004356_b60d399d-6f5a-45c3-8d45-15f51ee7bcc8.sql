ALTER TABLE public.cargos ADD COLUMN IF NOT EXISTS entrevistadores jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.cargos
SET entrevistadores = jsonb_build_array(jsonb_build_object('id', entrevistador_funcionario_id::text, 'nome', coalesce(entrevistador_nome, '')))
WHERE entrevistador_funcionario_id IS NOT NULL AND entrevistadores = '[]'::jsonb;