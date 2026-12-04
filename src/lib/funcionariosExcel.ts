import type { Funcionario } from "@/contexts/FuncionariosContext";

export type TipoRelatorioFuncionarios = "situacao" | "movimentacoes" | "vencimentos" | "aniversariantes";
export type ReferenciasFuncionarios = { cargos: Record<string, string>; clientes: Record<string, string> };
export type ExameFuncionarioExcel = {
  funcionario_id: string;
  tipo_exame: string;
  data_realizacao?: string | null;
  data_vencimento: string;
  resultado?: string;
  clinica?: string;
};
type Formula = { formula: string; result: number };
type Valor = string | number | boolean | null | undefined | Formula;
export type SecaoExcelFuncionarios = { nome: string; titulo: string; colunas: string[]; linhas: Valor[][] };
export type PlanilhaFuncionarios = { arquivo: string; filtros: string[]; secoes: SecaoExcelFuncionarios[] };

const vazio = (v: unknown) => v === null || v === undefined || v === "" ? "—" : String(v);
const simNao = (v: boolean) => v ? "Sim" : "Não";

export function dataLocal(valor?: string | null): Date | null {
  const texto = String(valor ?? "").trim();
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  const partes = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : br ? [Number(br[3]), Number(br[2]), Number(br[1])] : [];
  if (partes.length !== 3) return null;
  const [ano = 0, mes = 0, dia = 0] = partes;
  const data = new Date(ano, mes - 1, dia);
  return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia ? data : null;
}

export function dataBR(valor?: string | null): string {
  const d = dataLocal(valor);
  return d ? d.toLocaleDateString("pt-BR") : "—";
}

export function hojeLocalISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function diasAte(valor: string, hoje = hojeLocalISO()): number | null {
  const data = dataLocal(valor), base = dataLocal(hoje);
  if (!data || !base) return null;
  const utc = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc(data) - utc(base)) / 86400000);
}

function numeroBR(valor: string): number | string {
  const texto = String(valor ?? "").trim();
  if (!texto) return "";
  const normalizado = texto.replace(/R\$|\s/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : texto;
}

function tempoEmpresa(admissao: string, fim: string): string {
  const inicio = dataLocal(admissao), final = dataLocal(fim);
  if (!inicio || !final || final < inicio) return "—";
  let anos = final.getFullYear() - inicio.getFullYear();
  let meses = final.getMonth() - inicio.getMonth();
  if (final.getDate() < inicio.getDate()) meses -= 1;
  if (meses < 0) { anos -= 1; meses += 12; }
  const partes: string[] = [];
  if (anos > 0) partes.push(`${anos} ano${anos === 1 ? "" : "s"}`);
  if (meses > 0) partes.push(`${meses} ${meses === 1 ? "mês" : "meses"}`);
  return partes.length ? partes.join(" e ") : "Menos de 1 mês";
}

const nomeCargo = (f: Funcionario, refs: ReferenciasFuncionarios) => refs.cargos[f.cargoId] || "—";
const nomeCliente = (f: Funcionario, refs: ReferenciasFuncionarios) => refs.clientes[f.clienteId] || "—";

export const colunasDadosFuncionarios = [
  "Nome", "CPF", "RG", "Órgão emissor", "Nascimento", "Sexo", "Estado civil", "Nacionalidade", "Naturalidade",
  "Nome da mãe", "Nome do pai", "Telefone", "WhatsApp", "E-mail", "PCD", "Tipo PCD", "CEP", "Logradouro", "Número",
  "Complemento", "Bairro", "Cidade", "UF", "Cargo", "Cliente/Unidade", "Admissão", "Demissão", "Tipo de contrato",
  "Salário (R$)", "Jornada", "CTPS", "Série CTPS", "PIS/PASEP", "Banco", "Agência", "Conta", "Tipo de conta", "Chave PIX",
  "Título de eleitor", "Zona", "Seção", "CNH", "Categoria CNH", "Validade CNH", "Certificado reservista", "Camisa",
  "Calça", "Calçado", "Peso", "Altura", "Status", "Início experiência", "Fim 1ª etapa", "Fim experiência", "Experiência renovada",
  "Escolaridade", "Curso/Formação", "Conselho de classe", "Número do conselho", "Expedição do conselho", "UF do conselho",
  "Dependentes", "NRs", "EPIs", "Uniformes", "Passagens", "Contatos de emergência", "Documentos anexados", "Observações",
] as const;

export function linhaDadosFuncionario(f: Funcionario, refs: ReferenciasFuncionarios): Valor[] {
  return [
    f.nome, f.cpf, f.rg, f.orgaoEmissor, dataBR(f.dataNascimento), f.sexo, f.estadoCivil, f.nacionalidade, f.naturalidade,
    f.nomeMae, f.nomePai, f.telefone, f.telefoneWhatsapp, f.email, simNao(f.pcd), f.tipoPcd, f.cep, f.logradouro, f.numero,
    f.complemento, f.bairro, f.cidade, f.uf, nomeCargo(f, refs), nomeCliente(f, refs), dataBR(f.dataAdmissao), dataBR(f.dataDemissao),
    f.tipoContrato, numeroBR(f.salario), f.jornadaTrabalho, f.ctps, f.serieCtps, f.pis, f.banco, f.agencia, f.conta, f.tipoConta,
    f.chavePix, f.tituloEleitor, f.zonaEleitoral, f.secaoEleitoral, f.cnh, f.categoriaCnh, dataBR(f.validadeCnh), f.certificadoReservista,
    f.tamanhoCamisa, f.tamanhoCalca, f.tamanhoCalcado, f.peso, f.altura, f.status, dataBR(f.experienciaInicio),
    dataBR(f.experienciaPrimeiraEtapa), dataBR(f.experienciaFim), simNao(f.experienciaRenovado), f.escolaridade, f.cursoFormacao,
    f.conselhoClasse, f.conselhoNumero, dataBR(f.conselhoDataExpedicao), f.conselhoUf, f.dependentes.length, f.nrs.length,
    f.epis.length, f.uniformes.length, f.passagens.length, f.contatosEmergencia.length, f.anexosDocumentos.length, f.observacoes,
  ];
}

function secao(nome: string, titulo: string, colunas: string[], linhas: Valor[][]): SecaoExcelFuncionarios {
  return { nome, titulo, colunas, linhas };
}

export function montarDadosFuncionarios(funcionarios: Funcionario[], refs: ReferenciasFuncionarios, filtros: string[] = []): PlanilhaFuncionarios {
  const secoes = [secao("Funcionários", "Cadastro completo", [...colunasDadosFuncionarios], funcionarios.map(f => linhaDadosFuncionario(f, refs)))];
  const dependentes = funcionarios.flatMap(f => f.dependentes.map(d => [f.nome, f.cpf, nomeCliente(f, refs), d.nome, d.cpf, dataBR(d.dataNascimento), d.grauParentesco, simNao(!!d.salarioFamilia), simNao(!!d.incapacidadeTrabalho)]));
  secoes.push(secao("Dependentes", "Dependentes dos funcionários", ["Funcionário", "CPF do funcionário", "Cliente/Unidade", "Dependente", "CPF", "Nascimento", "Parentesco", "Salário família", "Incapacidade"], dependentes));
  const nrs = funcionarios.flatMap(f => f.nrs.map(n => [f.nome, f.cpf, nomeCliente(f, refs), n.numero, n.descricao, dataBR(n.dataEntrega), dataBR(n.dataValidade), n.anexoNome || "—"]));
  secoes.push(secao("NRs", "Normas Regulamentadoras", ["Funcionário", "CPF", "Cliente/Unidade", "NR", "Descrição", "Entrega", "Validade", "Anexo"], nrs));
  const epis = funcionarios.flatMap(f => f.epis.map(e => [f.nome, f.cpf, nomeCliente(f, refs), e.descricao, e.ca, e.quantidade, dataBR(e.dataEntrega), dataBR(e.dataVencimento), e.pedido || "—", e.motivo || "—", e.responsavelDistribuicao || "—"]));
  secoes.push(secao("EPIs", "Equipamentos de Proteção Individual", ["Funcionário", "CPF", "Cliente/Unidade", "EPI", "CA", "Quantidade", "Entrega", "Vencimento", "Pedido", "Motivo", "Responsável"], epis));
  const uniformes = funcionarios.flatMap(f => f.uniformes.map(u => [f.nome, f.cpf, nomeCliente(f, refs), u.descricao, u.tamanho, u.quantidade, dataBR(u.dataEntrega), dataBR(u.dataVencimento)]));
  secoes.push(secao("Uniformes", "Uniformes entregues", ["Funcionário", "CPF", "Cliente/Unidade", "Uniforme", "Tamanho", "Quantidade", "Entrega", "Vencimento"], uniformes));
  const passagens = funcionarios.flatMap(f => f.passagens.map(p => [f.nome, f.cpf, nomeCliente(f, refs), p.tipoTransporte, p.itinerario, numeroBR(p.valorPassagem), p.quantidade, p.total]));
  secoes.push(secao("Passagens", "Passagens e transporte", ["Funcionário", "CPF", "Cliente/Unidade", "Transporte", "Itinerário", "Valor unitário (R$)", "Quantidade", "Total (R$)"], passagens));
  const contatos = funcionarios.flatMap(f => f.contatosEmergencia.map(c => [f.nome, f.cpf, c.nome, c.parentesco || "—", c.telefone || "—"]));
  secoes.push(secao("Contatos emergência", "Contatos de emergência", ["Funcionário", "CPF", "Contato", "Parentesco", "Telefone"], contatos));
  const pensoes = funcionarios.filter(f => f.pensaoAlimenticia && Object.keys(f.pensaoAlimenticia).length > 0).flatMap(f => {
    const p = f.pensaoAlimenticia;
    const base = [f.nome, f.cpf, p.processo || "—", p.percentualOuValor || "—", p.contaBancaria || "—", dataBR(p.dataInicio), dataBR(p.dataTermino), simNao(!!p.empresaAnteriorDescontava), p.observacoes || "—"];
    const beneficiarios = Array.isArray(p.beneficiarios) ? p.beneficiarios : [];
    return beneficiarios.length ? beneficiarios.map((b: any) => [...base, b.nome || "—", b.cpf || "—", b.representanteNome || "—", b.representanteCpf || "—"]) : [[...base, "—", "—", "—", "—"]];
  });
  secoes.push(secao("Pensões", "Pensão alimentícia e alimentandos", ["Funcionário", "CPF do funcionário", "Processo", "Percentual/Valor", "Conta bancária", "Início", "Término", "Empresa anterior descontava", "Observações", "Alimentando", "CPF do alimentando", "Representante", "CPF do representante"], pensoes));
  const documentos = funcionarios.flatMap(f => [
    ...f.anexosDocumentos.map(a => [f.nome, f.cpf, "Documentos", a.nome, a.descricao, dataBR(a.data), a.tamanho]),
    ...f.conselhoAnexos.map(a => [f.nome, f.cpf, "Conselho de classe", a.nome, a.descricao, dataBR(a.data), a.tamanho]),
  ]);
  secoes.push(secao("Documentos", "Documentos anexados (sem conteúdo dos arquivos)", ["Funcionário", "CPF", "Origem", "Arquivo", "Descrição", "Data", "Tamanho (bytes)"], documentos));
  return { arquivo: "dados-funcionarios", filtros, secoes };
}

function noPeriodo(data: string, inicio?: string, fim?: string): boolean {
  const d = dataLocal(data);
  if (!d) return false;
  const i = dataLocal(inicio), f = dataLocal(fim);
  return (!i || d >= i) && (!f || d <= f);
}

function resumoComFormula(linhas: [string, number][], detalhe: string, coluna: string, total: number): Valor[][] {
  const fim = Math.max(6, total + 5);
  return linhas.map(([nome, quantidade], i) => [nome, {
    formula: `COUNTIF('${detalhe}'!$${coluna}$6:$${coluna}$${fim},A${i + 6})`,
    result: quantidade,
  }]);
}

export function montarRelatorioFuncionarios(
  tipo: TipoRelatorioFuncionarios,
  funcionarios: Funcionario[],
  refs: ReferenciasFuncionarios,
  opcoes: { dataInicio?: string; dataFim?: string; dias?: number; mes?: number; hoje?: string; exames?: ExameFuncionarioExcel[]; filtros?: string[] } = {},
): PlanilhaFuncionarios {
  const filtros = opcoes.filtros ?? [];
  if (tipo === "situacao") {
    const detalhe = funcionarios.map(f => [f.nome, f.cpf, nomeCargo(f, refs), nomeCliente(f, refs), f.telefone, dataBR(f.dataAdmissao), f.status, f.tipoContrato]);
    const contar = (valores: string[]) => [...valores.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>()).entries()]
      .sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
    const status = contar(funcionarios.map(f => f.status));
    const clientes = contar(funcionarios.map(f => nomeCliente(f, refs)));
    const cargos = contar(funcionarios.map(f => nomeCargo(f, refs)));
    const resumo: Valor[][] = [];
    const adicionar = (dimensao: string, valores: [string, number][], coluna: string) => {
      const fim = Math.max(6, detalhe.length + 5);
      valores.forEach(([nome, quantidade]) => {
        const linha = resumo.length + 6;
        resumo.push([dimensao, nome, { formula: `COUNTIF('Funcionários'!$${coluna}$6:$${coluna}$${fim},B${linha})`, result: quantidade }, {
          formula: `IFERROR(C${linha}/COUNTA('Funcionários'!$A$6:$A$${fim}),0)`, result: detalhe.length ? quantidade / detalhe.length : 0,
        }]);
      });
    };
    adicionar("Status", status, "G");
    adicionar("Cliente/Unidade", clientes, "D");
    adicionar("Cargo", cargos, "C");
    return { arquivo: "relatorio-funcionarios-situacao-lotacao", filtros, secoes: [
      secao("Resumo", "Situação e lotação — consolidado", ["Dimensão", "Grupo", "Quantidade", "Percentual"], resumo),
      secao("Funcionários", "Situação e lotação — detalhamento", ["Nome", "CPF", "Cargo", "Cliente/Unidade", "Telefone", "Admissão", "Status", "Contrato"], detalhe),
    ] };
  }

  if (tipo === "movimentacoes") {
    const hoje = opcoes.hoje ?? hojeLocalISO();
    const linhas = funcionarios.flatMap(f => {
      const base = [f.nome, f.cpf, nomeCargo(f, refs), nomeCliente(f, refs)];
      const saida: Valor[][] = [];
      if (noPeriodo(f.dataAdmissao, opcoes.dataInicio, opcoes.dataFim)) saida.push(["Admissão", ...base, dataBR(f.dataAdmissao), tempoEmpresa(f.dataAdmissao, hoje), f.status]);
      if (noPeriodo(f.dataDemissao, opcoes.dataInicio, opcoes.dataFim)) saida.push(["Desligamento", ...base, dataBR(f.dataDemissao), tempoEmpresa(f.dataAdmissao, f.dataDemissao), f.status]);
      return saida;
    }).sort((a, b) => String(a[1]).localeCompare(String(b[1]), "pt-BR"));
    const admissoes = linhas.filter(l => l[0] === "Admissão").length;
    const periodo = `Período: ${opcoes.dataInicio ? dataBR(opcoes.dataInicio) : "início"} a ${opcoes.dataFim ? dataBR(opcoes.dataFim) : "sem limite"}`;
    return { arquivo: "relatorio-funcionarios-admissoes-desligamentos", filtros: [...filtros, periodo], secoes: [
      secao("Resumo", "Admissões e desligamentos — consolidado", ["Movimentação", "Quantidade"], resumoComFormula([["Admissão", admissoes], ["Desligamento", linhas.length - admissoes]], "Movimentações", "A", linhas.length)),
      secao("Movimentações", "Admissões e desligamentos", ["Movimentação", "Nome", "CPF", "Cargo", "Cliente/Unidade", "Data", "Tempo de empresa", "Status atual"], linhas),
    ] };
  }

  if (tipo === "aniversariantes") {
    const hoje = opcoes.hoje ?? hojeLocalISO();
    const mes = Math.min(12, Math.max(1, Math.trunc(opcoes.mes ?? Number(hoje.slice(5, 7)))));
    const nomesMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const aniversariantes = funcionarios.filter(f => dataLocal(f.dataNascimento)?.getMonth() === mes - 1)
      .sort((a, b) => (dataLocal(a.dataNascimento)?.getDate() ?? 0) - (dataLocal(b.dataNascimento)?.getDate() ?? 0) || a.nome.localeCompare(b.nome, "pt-BR"));
    const linhas = aniversariantes.map(f => [f.nome, f.cpf, dataBR(f.dataNascimento), dataLocal(f.dataNascimento)?.getDate() ?? 0, nomeCargo(f, refs), nomeCliente(f, refs), f.telefone, f.telefoneWhatsapp, f.status]);
    const fim = Math.max(6, linhas.length + 5);
    return { arquivo: `relatorio-funcionarios-aniversariantes-${String(mes).padStart(2, "0")}`, filtros: [...filtros, `Mês: ${nomesMeses[mes - 1]}`], secoes: [
      secao("Resumo", "Aniversariantes do mês", ["Mês", "Aniversariantes"], [[`${nomesMeses[mes - 1]}`, { formula: `COUNTA('Aniversariantes'!$A$6:$A$${fim})`, result: linhas.length }]]),
      secao("Aniversariantes", `Aniversariantes de ${nomesMeses[mes - 1]}`, ["Nome", "CPF", "Nascimento", "Dia", "Cargo", "Cliente/Unidade", "Telefone", "WhatsApp", "Status"], linhas),
    ] };
  }

  const hoje = opcoes.hoje ?? hojeLocalISO();
  const limite = Math.min(365, Math.max(0, Math.trunc(opcoes.dias ?? 30)));
  const ids = new Set(funcionarios.map(f => f.id));
  type Vencimento = { origem: string; f: Funcionario; item: string; data: string; detalhe?: string };
  const itens: Vencimento[] = [];
  funcionarios.forEach(f => {
    if (f.status !== "Inativo") {
      if (f.experienciaPrimeiraEtapa && !f.experienciaRenovado) itens.push({ origem: "Experiência", f, item: "1ª etapa", data: f.experienciaPrimeiraEtapa });
      if (f.experienciaFim) itens.push({ origem: "Experiência", f, item: f.experienciaRenovado ? "2ª etapa / fim" : "Fim da experiência", data: f.experienciaFim });
    }
    f.nrs.forEach(n => { if (n.dataValidade) itens.push({ origem: "NR", f, item: `NR ${n.numero} — ${n.descricao}`, data: n.dataValidade as string }); });
  });
  (opcoes.exames ?? []).filter(e => ids.has(e.funcionario_id)).forEach(e => {
    const f = funcionarios.find(func => func.id === e.funcionario_id);
    if (f && e.data_vencimento) itens.push({ origem: "Exame", f, item: e.tipo_exame, data: e.data_vencimento, detalhe: [e.resultado, e.clinica].filter(Boolean).join(" — ") });
  });
  const vencimentos = itens.map(item => ({ ...item, dias: diasAte(item.data, hoje) })).filter((item): item is typeof item & { dias: number } => item.dias !== null && item.dias <= limite)
    .sort((a, b) => a.dias - b.dias || a.f.nome.localeCompare(b.f.nome, "pt-BR"));
  const linhas = vencimentos.map(v => [v.origem, v.f.nome, v.f.cpf, nomeCliente(v.f, refs), nomeCargo(v.f, refs), v.item, dataBR(v.data), v.dias, v.dias < 0 ? "Vencido" : v.dias === 0 ? "Vence hoje" : "A vencer", v.detalhe || "—"]);
  const contar = (origem: string) => vencimentos.filter(v => v.origem === origem).length;
  return { arquivo: "relatorio-funcionarios-vencimentos", filtros: [...filtros, `Vencidos e próximos ${limite} dias; posição em ${dataBR(hoje)}`], secoes: [
    secao("Resumo", "Vencimentos — consolidado", ["Origem", "Quantidade"], resumoComFormula([["Experiência", contar("Experiência")], ["NR", contar("NR")], ["Exame", contar("Exame")]], "Vencimentos", "A", linhas.length)),
    secao("Vencimentos", "Experiência, NRs e exames", ["Origem", "Funcionário", "CPF", "Cliente/Unidade", "Cargo", "Item/Etapa", "Vencimento", "Dias", "Situação", "Detalhes"], linhas),
  ] };
}

async function gerarWorkbook(planilha: PlanilhaFuncionarios) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "SGM Lasant";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;
  const gerado = new Date().toLocaleString("pt-BR");
  for (const s of planilha.secoes) {
    const ws = wb.addWorksheet(s.nome.slice(0, 31), { views: [{ state: "frozen", ySplit: 5 }] });
    ws.addRow([`SGM LASANT — ${s.titulo}`]);
    ws.mergeCells(1, 1, 1, s.colunas.length);
    ws.addRow([planilha.filtros.length ? planilha.filtros.join(" | ") : "Todos os registros da seleção atual."]);
    ws.mergeCells(2, 1, 2, s.colunas.length);
    ws.addRow([`Fonte: Funcionários / SGM Lasant. Gerado em ${gerado}.`]);
    ws.mergeCells(3, 1, 3, s.colunas.length);
    ws.addRow([]);
    ws.addRow(s.colunas);
    s.linhas.forEach(linha => ws.addRow(linha));
    ws.columns.forEach((coluna, i) => {
      const titulo = s.colunas[i] ?? "";
      const maior = s.linhas.slice(0, 300).reduce((max, linha) => Math.max(max, String(linha[i] ?? "").length), titulo.length);
      coluna.width = Math.min(45, Math.max(12, maior + 2));
    });
    ws.eachRow(row => row.eachCell(cell => {
      cell.font = { name: "Arial", size: 10 };
      cell.alignment = { vertical: "top", wrapText: true };
    }));
    [1, 5].forEach(n => ws.getRow(n).eachCell(cell => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A6B" } };
      cell.font = { name: "Arial", size: n === 1 ? 13 : 10, bold: true, color: { argb: "FFFFFFFF" } };
    }));
    ws.getRow(1).height = 26;
    ws.getRow(2).height = 36;
    ws.getRow(5).height = 30;
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: Math.max(5, ws.rowCount), column: s.colunas.length } };
    s.colunas.forEach((titulo, i) => {
      if (titulo.includes("(R$)")) ws.getColumn(i + 1).numFmt = '"R$" #,##0.00';
      if (titulo === "Percentual") ws.getColumn(i + 1).numFmt = "0.0%";
    });
    if (s.nome === "Vencimentos") {
      for (let n = 6; n <= ws.rowCount; n++) {
        const situacao = String(ws.getCell(n, 9).value ?? "");
        if (situacao === "Vencido" || situacao === "Vence hoje") ws.getRow(n).eachCell(cell => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: situacao === "Vencido" ? "FFFEE2E2" : "FFFEF3C7" } };
        });
      }
    }
  }
  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function baixar(planilha: PlanilhaFuncionarios) {
  const blob = await gerarWorkbook(planilha);
  const nome = `${planilha.arquivo}-${hojeLocalISO()}.xlsx`;
  const file = new File([blob], nome, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nome }); return; } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function baixarDadosFuncionariosExcel(funcionarios: Funcionario[], refs: ReferenciasFuncionarios, filtros: string[] = []) {
  await baixar(montarDadosFuncionarios(funcionarios, refs, filtros));
}

export async function baixarRelatorioFuncionariosExcel(tipo: TipoRelatorioFuncionarios, funcionarios: Funcionario[], refs: ReferenciasFuncionarios, opcoes: Parameters<typeof montarRelatorioFuncionarios>[3] = {}) {
  await baixar(montarRelatorioFuncionarios(tipo, funcionarios, refs, opcoes));
}
