/**
 * Quadro de Atividades do PMOC: as atividades são separadas por tipo de
 * equipamento, cada tipo em página própria. O tipo vem da rotina da
 * biblioteca que originou a atividade; atividade manual usa o equipamento
 * informado nela.
 */
export interface AtividadeQuadro {
  descricao?: string | null;
  periodicidade?: string | null;
  equipamentoNome?: string | null;
}

export interface RotinaQuadro {
  titulo?: string | null;
  descricao?: string | null;
  tipoEquipamento?: string | null;
  grupoId?: string | null;
}

export interface GrupoQuadro<T> { tipo: string; atividades: T[] }

export const SEM_TIPO_EQUIPAMENTO = "Sem tipo de equipamento";
export const SEM_GRUPO_MANUTENCAO = "Sem grupo de manutenção";
export const QUADRO_PERIODOS = ["Semanal", "Quinzenal", "Mensal", "Bimestral", "Trimestral", "Semestral", "Anual"];

const SEPARADOR = " — ";
const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/** Posição da periodicidade no quadro; -1 quando não é uma das sete colunas. */
export const indicePeriodicidade = (p?: string | null) => QUADRO_PERIODOS.findIndex(x => norm(x) === norm(p));

function indexar(rotinas: RotinaQuadro[], valor: (r: RotinaQuadro) => string = r => (r.tipoEquipamento ?? "").trim()) {
  const exato = new Map<string, Set<string>>();
  const titulo = new Map<string, Set<string>>();
  const incluir = (mapa: Map<string, Set<string>>, chave: string, tipo: string) => {
    if (!chave) return;
    const tipos = mapa.get(chave) ?? new Set<string>();
    tipos.add(tipo);
    mapa.set(chave, tipos);
  };
  for (const r of rotinas) {
    const tipo = valor(r);
    if (!tipo) continue;
    const t = (r.titulo ?? "").trim();
    const d = (r.descricao ?? "").trim();
    incluir(exato, norm(d ? `${t}${SEPARADOR}${d}` : t), tipo);
    incluir(titulo, norm(t), tipo);
  }
  return { exato, titulo };
}

const unico = (tipos?: Set<string>) => (tipos && tipos.size === 1 ? [...tipos][0] ?? "" : "");

function resolver(a: AtividadeQuadro, idx: ReturnType<typeof indexar>): string {
  const descricao = (a.descricao ?? "").trim();
  return (
    unico(idx.exato.get(norm(descricao))) ||
    // Título igual em mais de um tipo não identifica o equipamento.
    unico(idx.titulo.get(norm(descricao.split(SEPARADOR)[0]))) ||
    (a.equipamentoNome ?? "").trim() ||
    SEM_TIPO_EQUIPAMENTO
  );
}

export function tipoEquipamentoDaAtividade(a: AtividadeQuadro, rotinas: RotinaQuadro[]): string {
  return resolver(a, indexar(rotinas));
}

/** Grupos em ordem alfabética, "sem tipo" por último; dentro de cada um, por periodicidade e código. */
export function agruparPorTipoEquipamento<T extends AtividadeQuadro>(atividades: T[], rotinas: RotinaQuadro[]): GrupoQuadro<T>[] {
  const idx = indexar(rotinas);
  const grupos = new Map<string, GrupoQuadro<T>>();
  for (const a of atividades) {
    const tipo = resolver(a, idx);
    const chave = norm(tipo);
    const g = grupos.get(chave) ?? { tipo, atividades: [] };
    g.atividades.push(a);
    grupos.set(chave, g);
  }
  const ordem = (p?: string | null) => { const i = indicePeriodicidade(p); return i < 0 ? 99 : i; };
  const lista = [...grupos.values()];
  for (const g of lista) {
    g.atividades.sort((x, y) => ordem(x.periodicidade) - ordem(y.periodicidade)
      || (x.descricao ?? "").localeCompare(y.descricao ?? "", "pt-BR", { numeric: true }));
  }
  const semTipo = norm(SEM_TIPO_EQUIPAMENTO);
  return lista.sort((x, y) => Number(norm(x.tipo) === semTipo) - Number(norm(y.tipo) === semTipo)
    || x.tipo.localeCompare(y.tipo, "pt-BR", { numeric: true }));
}

export interface SegmentoGrupo<T> { grupo: string; atividades: T[] }

/**
 * Divide as atividades (já ordenadas) pelo grupo de manutenção da rotina de origem.
 * Grupos em ordem alfabética, "sem grupo" por último. Lista vazia quando nenhuma
 * atividade tem grupo: o quadro fica sem a divisão.
 */
export function segmentarPorGrupoManutencao<T extends AtividadeQuadro>(atividades: T[], rotinas: RotinaQuadro[], nomesGrupo: Map<string, string>): SegmentoGrupo<T>[] {
  const idx = indexar(rotinas, r => (r.grupoId && nomesGrupo.get(r.grupoId)?.trim()) || "");
  const segmentos = new Map<string, SegmentoGrupo<T>>();
  for (const a of atividades) {
    const d = (a.descricao ?? "").trim();
    const grupo = unico(idx.exato.get(norm(d))) || unico(idx.titulo.get(norm(d.split(SEPARADOR)[0]))) || SEM_GRUPO_MANUTENCAO;
    const s = segmentos.get(norm(grupo)) ?? { grupo, atividades: [] };
    s.atividades.push(a);
    segmentos.set(norm(grupo), s);
  }
  const sem = norm(SEM_GRUPO_MANUTENCAO);
  const lista = [...segmentos.values()];
  if (lista.every(s => norm(s.grupo) === sem)) return [];
  return lista.sort((x, y) => Number(norm(x.grupo) === sem) - Number(norm(y.grupo) === sem)
    || x.grupo.localeCompare(y.grupo, "pt-BR", { numeric: true }));
}
