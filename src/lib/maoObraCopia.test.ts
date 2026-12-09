import { describe, expect, it } from 'vitest';
import { copiarMaoObraSchema, validarDestinoCopiaMaoObra } from './maoObra';

describe('Destino da cópia mensal',()=>{
 const origem='2026-05-01',inicio='2026-01-01',fim='2026-12-31';
 it('permite copiar para outro mês sem medição',()=>expect(validarDestinoCopiaMaoObra(origem,'2026-11-01',inicio,fim,[])).toBeNull());
 it('não substitui uma medição existente',()=>expect(validarDestinoCopiaMaoObra(origem,'2026-11-01',inicio,fim,[{competencia:'2026-11-01'}])).toContain('Já existe'));
 it('preserva a origem impedindo cópia para o mesmo mês',()=>expect(validarDestinoCopiaMaoObra(origem,origem,inicio,fim,[])).toContain('diferente'));
 it('respeita a vigência',()=>expect(validarDestinoCopiaMaoObra(origem,'2027-01-01',inicio,fim,[])).toContain('vigência'));
 it('rejeita mês inválido no servidor',()=>{
 const entrada={clienteId:'00000000-0000-4000-8000-000000000001',contratoId:'00000000-0000-4000-8000-000000000002',origem,destino:'2026-13-01',revisao:0};
 expect(copiarMaoObraSchema.safeParse(entrada).success).toBe(false);
 expect(copiarMaoObraSchema.safeParse({...entrada,destino:origem}).success).toBe(false);
 expect(copiarMaoObraSchema.safeParse({...entrada,destino:'2026-11-01'}).success).toBe(true);
 });
});