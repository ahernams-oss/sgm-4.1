// Book de relatórios do Dashboard de Gestão de Pessoas.
// Cada relatório é uma tabela (título, colunas e linhas) montada só com os dados já
// carregados no dashboard; o mesmo resultado alimenta o PDF e o Excel.

export type Celula = string | number;

export interface ReqBook {
  id: string; numero: number; dataCriacao: string; unidade: string; cargoNome: string;
  tipoVaga: string; solicitante?: string; status: string; aprovadoPor?: string;
}
export interface CandidatoBook {
  nome: string; telefone?: string; etapaAtual?: string; contratacaoFinalizada?: boolean;
  dataContratacao?: string; statusPsicologico?: string; statusTecnico?: string; statusLiberacao?: string;
}
export interface ProcBook { id: string; numero?: number; requisicaoId: string; dataCriacao: string; candidatos: CandidatoBook[] }
export interface FuncBook {
  id: string; nome: string; cargoId: string; clienteId: string; status: string; tipoContrato: string;
  dataAdmissao: string; dataDemissao: string; dataNascimento: string; experienciaFim: string;
}
export interface ExameBook {
  funcionario_nome?: string | null; tipo_exame?: string | null; data_realizacao?: string | null;
  data_vencimento?: string | null; clinica?: string | null;
}

export interface DadosBook {
  requisicoes: ReqBook[];
  processos: ProcBook[];
  funcionarios: FuncBook[];
  exames: ExameBook[];
  nomeCliente: (id: string) => string;
  nomeCargo: (id: string) => string;
  /** Período do dashboard; vale para admissões, desligamentos e contratações. */
  inicio?: Date | undefined;
  fim?: Date | undefined;
  hoje: Date;
}

export interface TabelaBook {
  head: string[];
  body: Celula[][];
  /** Colunas (índice) com valores em reais: saem como R$ no PDF e com duas casas no Excel. */
  moeda?: number[];
}

export type TipoBook =
  | "req_analitico" | "req_status" | "req_unidade" | "req_cargo"
  | "ps_resumo" | "ps_candidatos" | "ps_contratados"
  | "func_analitico" | "func_cliente" | "func_cargo" | "func_contrato"
  | "func_admissoes" | "func_desligamentos" | "func_aniversariantes" | "func_tempo_casa" | "func_experiencia"
  | "exames";

export interface RelatorioBook { value: TipoBook; label: string; desc: string }

export const GRUPOS_BOOK: { value: string; label: string; relatorios: RelatorioBook[] }[] = [
  {
    value: "requisicoes", label: "Requisições de Pessoal", relatorios: [
      { value: "req_analitico", label: "Requisições — Analítico", desc: "Lista completa com unidade, cargo, solicitante e status." },
      { value: "req_status", label: "Requisições por Status", desc: "Quantidade e percentual em cada status." },
      { value: "req_unidade", label: "Requisições por Unidade", desc: "Total por unidade, aberto por status." },
      { value: "req_cargo", label: "Requisições por Cargo", desc: "Cargos mais solicitados, com aprovadas e em aberto." },
    ],
  },
  {
    value: "processos", label: "Processos Seletivos", relatorios: [
      { value: "ps_resumo", label: "Processos Seletivos — Resumo", desc: "Um processo por linha, com candidatos, contratados e situação." },
      { value: "ps_candidatos", label: "Candidatos por Etapa", desc: "Todos os candidatos, com a etapa e a situação de cada um." },
      { value: "ps_contratados", label: "Contratados", desc: "Candidatos com contratação finalizada, no período do dashboard." },
    ],
  },
  {
    value: "funcionarios", label: "Funcionários", relatorios: [
      { value: "func_analitico", label: "Funcionários — Analítico", desc: "Lista com cargo, cliente, admissão, contrato e status." },
      { value: "func_cliente", label: "Funcionários por Cliente", desc: "Quadro por cliente: ativos, férias, afastados e inativos." },
      { value: "func_cargo", label: "Funcionários por Cargo", desc: "Quadro por cargo: ativos, férias, afastados e inativos." },
      { value: "func_contrato", label: "Funcionários por Tipo de Contrato", desc: "Quantidade e percentual de ativos por tipo de contrato." },
      { value: "func_admissoes", label: "Admissões", desc: "Admitidos no período do dashboard." },
      { value: "func_desligamentos", label: "Desligamentos", desc: "Desligados no período do dashboard." },
      { value: "func_aniversariantes", label: "Aniversariantes", desc: "Funcionários ativos por mês e dia de aniversário." },
      { value: "func_tempo_casa", label: "Tempo de Casa", desc: "Funcionários ativos, do mais antigo ao mais recente." },
      { value: "func_experiencia", label: "Contratos de Experiência a Vencer", desc: "Experiências em curso, com os dias restantes." },
    ],
  },
  {
    value: "saude", label: "Saúde Ocupacional", relatorios: [
      { value: "exames", label: "Exames Periódicos", desc: "Exames com vencimento e situação (vencido, a vencer, em dia)." },
    ],
  },
];

export const RELATORIOS_BOOK: RelatorioBook[] = GRUPOS_BOOK.flatMap((g) => g.relatorios);

const DIA = 86_400_000;
const STATUS_REQ = ["Pendente", "Em Análise", "Aprovada", "Reprovada", "Concluída"];
const STATUS_FUNC = ["Ativo", "Férias", "Afastado", "Inativo"];
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const ETAPAS: Record<string, string> = {
  entrevista_psicologica: "Entrevista Psicológica", entrevista_tecnica: "Entrevista Técnica",
  liberacao: "Liberação Final", contratacao: "Contratação",
};

/** Aceita AAAA-MM-DD (com ou sem hora) e DD/MM/AAAA; qualquer outra coisa vira null. */
export function parseDataBook(valor: string | null | undefined): Date | null {
  const v = (valor ?? "").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v);
  const [a, m, d] = iso ? [iso[1], iso[2], iso[3]] : br ? [br[3], br[2], br[1]] : [];
  if (!a || !m || !d) return null;
  const data = new Date(Number(a), Number(m) - 1, Number(d));
  return Number.isNaN(data.getTime()) || data.getMonth() !== Number(m) - 1 ? null : data;
}

const p2 = (n: number) => String(n).padStart(2, "0");
const fmt = (d: Date | null) => (d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}` : "");
const fmtTexto = (v: string | null | undefined) => fmt(parseDataBook(v)) || (v ?? "").trim();
const pct = (n: number, total: number) => (total > 0 ? `${((n / total) * 100).toFixed(1).replace(".", ",")}%` : "0,0%");
const ordem = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });
const ou = (v: string | null | undefined, padrao: string) => (v ?? "").trim() || padrao;
const tempo = (d: Date | null) => d?.getTime() ?? 0;

function noPeriodo(data: Date | null, d: DadosBook): boolean {
  if (!d.inicio && !d.fim) return true;
  if (!data) return false;
  if (d.inicio && data.getTime() < new Date(d.inicio).setHours(0, 0, 0, 0)) return false;
  if (d.fim && data.getTime() > new Date(d.fim).setHours(23, 59, 59, 999)) return false;
  return true;
}

function agrupar<T>(itens: T[], chave: (i: T) => string): [string, T[]][] {
  const mapa = new Map<string, T[]>();
  for (const i of itens) { const k = chave(i); mapa.set(k, [...(mapa.get(k) ?? []), i]); }
  return Array.from(mapa.entries()).sort((a, b) => b[1].length - a[1].length || ordem(a[0], b[0]));
}

const numeroPs = (p: ProcBook) => `${p2(p.numero ?? 0)}-${parseDataBook(p.dataCriacao)?.getFullYear() ?? ""}`.replace(/-$/, "");

function situacaoCandidato(c: CandidatoBook): string {
  if (c.contratacaoFinalizada) return "Contratado";
  if ([c.statusPsicologico, c.statusTecnico, c.statusLiberacao].includes("reprovado")) return "Reprovado";
  return "Em andamento";
}

function situacaoProcesso(p: ProcBook, statusReq: string | undefined): string {
  if (p.candidatos.some((c) => c.contratacaoFinalizada)) return "Concluído";
  if ((statusReq ?? "").trim().toLowerCase() === "cancelada") return "Cancelado";
  if (p.candidatos.some((c) => c.etapaAtual === "liberacao")) return "Em liberação";
  return "Em andamento";
}

export function situacaoExame(vencimento: string | null | undefined, hoje: Date): string {
  const v = parseDataBook(vencimento);
  if (!v) return "Sem vencimento";
  const dias = Math.round((v.getTime() - new Date(hoje).setHours(0, 0, 0, 0)) / DIA);
  return dias < 0 ? "Vencido" : dias <= 30 ? "A vencer (30 dias)" : "Em dia";
}

export function tempoDeCasa(admissao: Date, hoje: Date): string {
  let meses = (hoje.getFullYear() - admissao.getFullYear()) * 12 + hoje.getMonth() - admissao.getMonth();
  if (hoje.getDate() < admissao.getDate()) meses--;
  if (meses < 0) meses = 0;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [anos ? `${anos} ano${anos > 1 ? "s" : ""}` : "", resto ? `${resto} ${resto > 1 ? "meses" : "mês"}` : ""].filter(Boolean);
  return partes.join(" e ") || "Menos de 1 mês";
}

function quadroPorStatus(funcionarios: FuncBook[], rotulo: string, chave: (f: FuncBook) => string): TabelaBook {
  const grupos = agrupar(funcionarios, chave);
  const conta = (lista: FuncBook[], s: string) => lista.filter((f) => f.status === s).length;
  const body: Celula[][] = grupos.map(([nome, lista]) => [nome, lista.length, ...STATUS_FUNC.map((s) => conta(lista, s))]);
  if (body.length) body.push(["TOTAL", funcionarios.length, ...STATUS_FUNC.map((s) => conta(funcionarios, s))]);
  return { head: [rotulo, "Total", "Ativos", "Férias", "Afastados", "Inativos"], body };
}

export function montarRelatorioBook(tipo: TipoBook, d: DadosBook): TabelaBook {
  const cliente = (f: FuncBook) => ou(d.nomeCliente(f.clienteId), "Sem cliente");
  const cargo = (f: FuncBook) => ou(d.nomeCargo(f.cargoId), "Sem cargo");
  const req = (id: string) => d.requisicoes.find((r) => r.id === id);
  const processos = d.processos.filter((p) => req(p.requisicaoId));
  const ativos = d.funcionarios.filter((f) => f.status !== "Inativo");
  const linhaFunc = (f: FuncBook): Celula[] => [f.nome, cargo(f), cliente(f)];

  switch (tipo) {
    case "req_analitico":
      return {
        head: ["Nº", "Data", "Unidade", "Cargo", "Tipo de vaga", "Solicitante", "Status", "Aprovado por"],
        body: [...d.requisicoes].sort((a, b) => b.numero - a.numero).map((r) => [
          r.numero, fmtTexto(r.dataCriacao), r.unidade, r.cargoNome, r.tipoVaga, r.solicitante ?? "", r.status, r.aprovadoPor ?? "",
        ]),
      };
    case "req_status": {
      const grupos = agrupar(d.requisicoes, (r) => ou(r.status, "Sem status"));
      const body: Celula[][] = grupos.map(([s, l]) => [s, l.length, pct(l.length, d.requisicoes.length)]);
      if (body.length) body.push(["TOTAL", d.requisicoes.length, "100,0%"]);
      return { head: ["Status", "Quantidade", "%"], body };
    }
    case "req_unidade": {
      const linha = (nome: string, l: ReqBook[]): Celula[] => {
        const porStatus = STATUS_REQ.map((s) => l.filter((r) => r.status === s).length);
        return [nome, l.length, ...porStatus, l.length - porStatus.reduce((a, b) => a + b, 0)];
      };
      const body = agrupar(d.requisicoes, (r) => ou(r.unidade, "Sem unidade")).map(([u, l]) => linha(u, l));
      if (body.length) body.push(linha("TOTAL", d.requisicoes));
      return { head: ["Unidade", "Total", ...STATUS_REQ, "Outros"], body };
    }
    case "req_cargo":
      return {
        head: ["Cargo", "Total", "Aprovadas", "Em aberto", "% do total"],
        body: agrupar(d.requisicoes, (r) => ou(r.cargoNome, "Sem cargo")).map(([c, l]) => [
          c, l.length, l.filter((r) => r.status === "Aprovada").length,
          l.filter((r) => r.status === "Pendente" || r.status === "Em Análise").length, pct(l.length, d.requisicoes.length),
        ]),
      };
    case "ps_resumo":
      return {
        head: ["Processo", "RP", "Cargo", "Unidade", "Abertura", "Candidatos", "Contratados", "Situação"],
        body: [...processos].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0)).map((p) => {
          const r = req(p.requisicaoId);
          return [numeroPs(p), r?.numero ?? "", r?.cargoNome ?? "", r?.unidade ?? "", fmtTexto(p.dataCriacao),
            p.candidatos.length, p.candidatos.filter((c) => c.contratacaoFinalizada).length, situacaoProcesso(p, r?.status)];
        }),
      };
    case "ps_candidatos":
      return {
        head: ["Processo", "Cargo", "Unidade", "Candidato", "Telefone", "Etapa", "Situação"],
        body: [...processos].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0)).flatMap((p) => {
          const r = req(p.requisicaoId);
          return [...p.candidatos].sort((a, b) => ordem(a.nome, b.nome)).map((c): Celula[] => [
            numeroPs(p), r?.cargoNome ?? "", r?.unidade ?? "", c.nome, c.telefone ?? "", ETAPAS[c.etapaAtual ?? ""] ?? "", situacaoCandidato(c),
          ]);
        }),
      };
    case "ps_contratados":
      return {
        head: ["Candidato", "Processo", "Cargo", "Unidade", "Data da contratação"],
        body: processos.flatMap((p) => p.candidatos.filter((c) => c.contratacaoFinalizada).map((c) => ({ p, c, data: parseDataBook(c.dataContratacao) })))
          .filter((x) => noPeriodo(x.data, d))
          .sort((a, b) => tempo(b.data) - tempo(a.data) || ordem(a.c.nome, b.c.nome))
          .map(({ p, c, data }) => { const r = req(p.requisicaoId); return [c.nome, numeroPs(p), r?.cargoNome ?? "", r?.unidade ?? "", fmt(data)]; }),
      };
    case "func_analitico":
      return {
        head: ["Funcionário", "Cargo", "Cliente", "Admissão", "Contrato", "Status"],
        body: [...d.funcionarios].sort((a, b) => ordem(a.nome, b.nome)).map((f) => [...linhaFunc(f), fmtTexto(f.dataAdmissao), f.tipoContrato, f.status]),
      };
    case "func_cliente": return quadroPorStatus(d.funcionarios, "Cliente", cliente);
    case "func_cargo": return quadroPorStatus(d.funcionarios, "Cargo", cargo);
    case "func_contrato": {
      const body: Celula[][] = agrupar(ativos, (f) => ou(f.tipoContrato, "Não informado")).map(([t, l]) => [t, l.length, pct(l.length, ativos.length)]);
      if (body.length) body.push(["TOTAL", ativos.length, "100,0%"]);
      return { head: ["Tipo de contrato", "Funcionários", "%"], body };
    }
    case "func_admissoes":
    case "func_desligamentos": {
      const saida = tipo === "func_desligamentos";
      return {
        head: ["Funcionário", "Cargo", "Cliente", saida ? "Desligamento" : "Admissão", ...(saida ? ["Admissão"] : ["Status"])],
        body: d.funcionarios.map((f) => ({ f, data: parseDataBook(saida ? f.dataDemissao : f.dataAdmissao) }))
          .filter((x) => x.data && noPeriodo(x.data, d))
          .sort((a, b) => tempo(b.data) - tempo(a.data) || ordem(a.f.nome, b.f.nome))
          .map(({ f, data }) => [...linhaFunc(f), fmt(data), saida ? fmtTexto(f.dataAdmissao) : f.status]),
      };
    }
    case "func_aniversariantes":
      return {
        head: ["Mês", "Dia", "Funcionário", "Cargo", "Cliente"],
        body: ativos.map((f) => ({ f, n: parseDataBook(f.dataNascimento) })).filter((x): x is { f: FuncBook; n: Date } => !!x.n)
          .sort((a, b) => a.n.getMonth() - b.n.getMonth() || a.n.getDate() - b.n.getDate() || ordem(a.f.nome, b.f.nome))
          .map(({ f, n }) => [MESES[n.getMonth()] ?? "", n.getDate(), ...linhaFunc(f)]),
      };
    case "func_tempo_casa":
      return {
        head: ["Funcionário", "Cargo", "Cliente", "Admissão", "Tempo de casa"],
        body: ativos.map((f) => ({ f, a: parseDataBook(f.dataAdmissao) })).filter((x): x is { f: FuncBook; a: Date } => !!x.a)
          .sort((a, b) => a.a.getTime() - b.a.getTime() || ordem(a.f.nome, b.f.nome))
          .map(({ f, a }) => [...linhaFunc(f), fmt(a), tempoDeCasa(a, d.hoje)]),
      };
    case "func_experiencia": {
      const inicioHoje = new Date(d.hoje).setHours(0, 0, 0, 0);
      return {
        head: ["Funcionário", "Cargo", "Cliente", "Admissão", "Fim da experiência", "Dias restantes"],
        body: ativos.map((f) => ({ f, fim: parseDataBook(f.experienciaFim) })).filter((x): x is { f: FuncBook; fim: Date } => !!x.fim && x.fim.getTime() >= inicioHoje)
          .sort((a, b) => a.fim.getTime() - b.fim.getTime() || ordem(a.f.nome, b.f.nome))
          .map(({ f, fim }) => [...linhaFunc(f), fmtTexto(f.dataAdmissao), fmt(fim), Math.round((fim.getTime() - inicioHoje) / DIA)]),
      };
    }
    case "exames":
      return {
        head: ["Funcionário", "Tipo de exame", "Realização", "Vencimento", "Situação", "Clínica"],
        body: [...d.exames].sort((a, b) => (tempo(parseDataBook(a.data_vencimento)) || Infinity) - (tempo(parseDataBook(b.data_vencimento)) || Infinity))
          .map((e) => [e.funcionario_nome ?? "", e.tipo_exame ?? "", fmtTexto(e.data_realizacao), fmtTexto(e.data_vencimento), situacaoExame(e.data_vencimento, d.hoje), e.clinica ?? ""]),
      };
  }
}
