/** Busca e filtros da Biblioteca de Rotinas do PMOC (apenas apresentação). */
export interface RotinaFiltravel {
  titulo?: string | null;
  descricao?: string | null;
  tipoEquipamento?: string | null;
  tipoAtividade?: string | null;
  periodicidadeSugerida?: string | null;
}

export interface FiltrosBibliotecaPmoc {
  busca: string;
  tipoEquipamento: string;
  tipoAtividade: string;
  periodicidade: string;
}

export const FILTROS_BIBLIOTECA_VAZIOS: FiltrosBibliotecaPmoc = { busca: "", tipoEquipamento: "", tipoAtividade: "", periodicidade: "" };

const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Todos os termos digitados precisam aparecer no título, na descrição ou nos demais campos; filtro vazio significa "todos". */
export function filtrarRotinasBiblioteca<T extends RotinaFiltravel>(rotinas: T[], filtros: FiltrosBibliotecaPmoc): T[] {
  const termos = norm(filtros.busca).split(/\s+/).filter(Boolean);
  const equip = norm(filtros.tipoEquipamento);
  const ativ = norm(filtros.tipoAtividade);
  const period = norm(filtros.periodicidade);
  return rotinas.filter(r => {
    if (equip && norm(r.tipoEquipamento) !== equip) return false;
    if (ativ && norm(r.tipoAtividade) !== ativ) return false;
    if (period && norm(r.periodicidadeSugerida) !== period) return false;
    if (termos.length === 0) return true;
    const texto = norm([r.titulo, r.descricao, r.tipoEquipamento, r.tipoAtividade, r.periodicidadeSugerida].filter(Boolean).join(" "));
    return termos.every(t => texto.includes(t));
  });
}

/** Valores distintos de um campo, em ordem alfabética pt-BR, para montar as opções dos filtros. */
export function opcoesDaBiblioteca<T extends RotinaFiltravel>(rotinas: T[], campo: keyof RotinaFiltravel): string[] {
  const vistos = new Map<string, string>();
  for (const r of rotinas) {
    const v = (r[campo] ?? "").trim();
    if (v && !vistos.has(norm(v))) vistos.set(norm(v), v);
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export interface AtividadePlanoFiltravel { descricao?: string | null; equipamentoNome?: string | null; tipo?: string | null; periodicidade?: string | null; }
export interface FiltrosAtividadesPlano { busca: string; tipo: string; periodicidade: string; }
export const FILTROS_ATIVIDADES_VAZIOS: FiltrosAtividadesPlano = { busca: "", tipo: "", periodicidade: "" };

/** Busca livre (descrição, equipamento, tipo e periodicidade) e filtros das atividades de um plano; apenas apresentação. */
export function filtrarAtividadesPlano<T extends AtividadePlanoFiltravel>(atividades: T[], filtros: FiltrosAtividadesPlano): T[] {
  const termos = norm(filtros.busca).split(/\s+/).filter(Boolean);
  const tipo = norm(filtros.tipo);
  const period = norm(filtros.periodicidade);
  return atividades.filter(a => {
    if (tipo && norm(a.tipo) !== tipo) return false;
    if (period && norm(a.periodicidade) !== period) return false;
    if (termos.length === 0) return true;
    const texto = norm([a.descricao, a.equipamentoNome, a.tipo, a.periodicidade].filter(Boolean).join(" "));
    return termos.every(t => texto.includes(t));
  });
}
