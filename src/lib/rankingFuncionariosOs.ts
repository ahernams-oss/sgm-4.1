/**
 * Ranking de funcionários a partir das Ordens de Serviço.
 * Pontuação pela complexidade da OS: Baixa = 1 pt, Média = 3 pts, Alta = 5 pts.
 * Uma OS conta para cada profissional informado nela.
 */
export type CriterioRanking = "pontos" | "quantidade";

export interface OrdemParaRanking {
  situacao?: string | null;
  complexidade?: string | null;
  profissionais?: ReadonlyArray<{ funcionarioId?: string; id?: string; nome?: string; cargo?: string }> | null;
}

export interface LinhaRankingFuncionario {
  id: string;
  nome: string;
  cargo: string;
  total: number;
  concluidas: number;
  abertas: number;
  pontos: number;
  baixa: number;
  media: number;
  alta: number;
}

const SITUACOES_CONCLUIDAS = new Set(["Validada", "Executada", "Serviço Confirmado"]);

export function pontosPorComplexidade(complexidade?: string | null): { pontos: number; nivel: "Baixa" | "Média" | "Alta" } {
  const c = (complexidade || "").trim().toLowerCase();
  if (c.startsWith("a")) return { pontos: 5, nivel: "Alta" };
  if (c.startsWith("m")) return { pontos: 3, nivel: "Média" };
  return { pontos: 1, nivel: "Baixa" };
}

export function ordenarRanking(linhas: ReadonlyArray<LinhaRankingFuncionario>, criterio: CriterioRanking): LinhaRankingFuncionario[] {
  const nome = (a: LinhaRankingFuncionario, b: LinhaRankingFuncionario) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
  return [...linhas].sort((a, b) =>
    criterio === "pontos"
      ? b.pontos - a.pontos || b.concluidas - a.concluidas || nome(a, b)
      : b.total - a.total || b.concluidas - a.concluidas || nome(a, b),
  );
}

export function calcularRankingFuncionarios(ordens: ReadonlyArray<OrdemParaRanking>, criterio: CriterioRanking): LinhaRankingFuncionario[] {
  const mapa = new Map<string, LinhaRankingFuncionario>();
  for (const o of ordens) {
    const { pontos, nivel } = pontosPorComplexidade(o.complexidade);
    const concluida = SITUACOES_CONCLUIDAS.has(o.situacao || "");
    for (const p of o.profissionais || []) {
      const id = p.funcionarioId || p.id || p.nome;
      if (!id) continue;
      let linha = mapa.get(id);
      if (!linha) {
        linha = { id, nome: p.nome || "Sem nome", cargo: p.cargo || "-", total: 0, concluidas: 0, abertas: 0, pontos: 0, baixa: 0, media: 0, alta: 0 };
        mapa.set(id, linha);
      }
      linha.total += 1;
      linha.pontos += pontos;
      if (nivel === "Baixa") linha.baixa += 1;
      else if (nivel === "Média") linha.media += 1;
      else linha.alta += 1;
      if (concluida) linha.concluidas += 1;
      else linha.abertas += 1;
    }
  }
  return ordenarRanking([...mapa.values()], criterio);
}
