import type { GrupoPermissao } from "@/contexts/PerfisAcessoContext";

// Organização visual: as chaves e as regras de autorização não são alteradas.
const MENUS_PERMISSOES: { grupo: string; chaves: string[] }[] = [
  { grupo: "Gestão de Pessoas", chaves: ["dashboard_gp", "requisicao_colaboradores", "processos_seletivos", "funcionarios", "epi_recebimento_facial", "epis_devolucoes", "mapa_funcionarios", "avaliacoes_desempenho", "rh_treinamentos", "rh_solicitacoes_portal", "rh_relatorios", "rh_holerites", "campanhas"] },
  { grupo: "Patrimônio", chaves: ["ferramentas"] },
  { grupo: "Engenharia e Manutenção", chaves: ["dashboard_ssos", "painel_smart_ssos", "plano_manutencao", "base_conhecimento"] },
  { grupo: "Solicitações de Serviço", chaves: ["solicitacao_servicos"] },
  { grupo: "Ordens de Serviço", chaves: ["ordem_servico", "os_assinatura"] },
  { grupo: "Obras", chaves: ["dashboard_medicoes", "rdo", "cronograma", "boletim_medicao", "eventograma", "contratos_terceiros", "medicoes", "bim"] },
  { grupo: "Compras e Suprimentos", chaves: ["dashboard_compras", "requisicoes_compras", "cotacoes", "aprovacao_smart", "pedidos_compra", "pc_assinatura", "inteligencia_compras", "recebimento", "estoque", "relatorios_estoque", "pregao"] },
  { grupo: "Licitações", chaves: ["licitacoes"] },
  { grupo: "Jurídico", chaves: ["juridico"] },
  { grupo: "Comunicação", chaves: ["comunicacao_mensagens", "comunicacao_avisos", "comunicacao_notificacoes", "comunicacao_whatsapp"] },
  { grupo: "PMOC", chaves: ["pmoc", "pmoc_valores"] },
  { grupo: "Qualidade", chaves: ["evidencias", "checklists"] },
  { grupo: "Assistente IA", chaves: ["chat_duda"] },
  { grupo: "Financeiro", chaves: ["financeiro.dashboard", "financeiro.contas_pagar", "financeiro.contas_receber", "financeiro.contas_bancarias", "financeiro.plano_contas", "financeiro.centros_custo", "financeiro.fluxo_caixa", "financeiro.dre", "financeiro.conciliacao", "financeiro.lancamentos", "financeiro.autorizacao", "financeiro.condicoes_pagamento", "financeiro.nfes_recebidas", "financeiro.relatorios"] },
  { grupo: "Faturamento", chaves: ["faturamentos"] },
  { grupo: "Gerencial", chaves: ["monitor_tv", "gerencial_dashboard", "gerencial_relatorios", "gerencial_multidim", "gerencial_mapa_clientes"] },
  { grupo: "Cadastros", chaves: ["empresa", "clientes", "mao_obra", "equipamentos", "fornecedores", "cargos", "epis_catalogo", "nrs_catalogo", "categorias_servicos", "servicos", "os_modelos", "responsaveis_tecnicos", "sco", "materiais_servicos", "categorias_compras", "fabricantes"] },
  { grupo: "Administração", chaves: ["usuarios", "perfis_acesso", "auditoria"] },
];

export function organizarPermissoesPorMenu(cadastrados: GrupoPermissao[]): GrupoPermissao[] {
  const modulos = new Map(cadastrados.flatMap(g => g.modulos.map(m => [m.key, m] as const)));
  const utilizados = new Set<string>();
  const resultado: GrupoPermissao[] = MENUS_PERMISSOES.map(menu => ({
    grupo: menu.grupo,
    modulos: menu.chaves.flatMap(chave => {
      const modulo = modulos.get(chave);
      if (!modulo || utilizados.has(chave)) return [];
      utilizados.add(chave);
      return [modulo];
    }),
  })).filter(g => g.modulos.length > 0);

  // Novas opções ainda não mapeadas permanecem visíveis no grupo de origem.
  for (const origem of cadastrados) {
    const restantes = origem.modulos.filter(m => !utilizados.has(m.key));
    if (!restantes.length) continue;
    const existente = resultado.find(g => g.grupo === origem.grupo);
    if (existente) existente.modulos.push(...restantes);
    else resultado.push({ grupo: origem.grupo, modulos: restantes });
    restantes.forEach(m => utilizados.add(m.key));
  }
  return resultado;
}

// Submenus que compartilham permissões são apenas projeções para a tela de perfis.
// O catálogo de autorização e as permissões já salvas permanecem intactos.
export function expandirSubmenusFaturamento(grupos: GrupoPermissao[]): GrupoPermissao[] {
  const modulos = new Map(grupos.flatMap(g => g.modulos.map(m => [m.key, m] as const)));
  const faturamentos = modulos.get("faturamentos");
  if (!faturamentos) return grupos;
  const clientes = modulos.get("clientes");
  const notas = modulos.get("financeiro.nfes_recebidas");
  const acoes = faturamentos.acoes ?? [];
  const submenus: GrupoPermissao["modulos"] = [
    ...(clientes ? [{ key: clientes.key, label: "Faturamento (por Contrato)", acoes: acoes.filter(a => ["faturamentos.criar", "faturamentos.editar", "faturamentos.excluir"].includes(a.key)) }] : []),
    { key: faturamentos.key, label: "Acompanhamento de Faturamentos", acoes: acoes.filter(a => a.key === "faturamentos.visualizar") },
    { key: faturamentos.key, label: "Transferência de Saldos (Contratos)", acoes: acoes.filter(a => a.key === "faturamentos.transferir_saldo") },
    ...(notas ? [{ key: notas.key, label: "NFS-e Emitidas" }] : []),
  ];
  return grupos.map(g => g.grupo === "Faturamento" ? { ...g, modulos: [...submenus, ...g.modulos.filter(m => m.key !== "faturamentos")] } : g);
}
const ACOES_CONTRATOS = ["clientes.gerenciar_contratos", "clientes.contratos_visualizar", "clientes.contratos_criar", "clientes.contratos_editar", "clientes.contratos_excluir"];

// Os submenus PMOC compartilham os acessos atuais do menu lateral.
// Esta projeção não cria permissões sem efeito nem altera perfis já salvos.
export function expandirSubmenusPmoc(grupos: GrupoPermissao[]): GrupoPermissao[] {
  return grupos.map(grupo => {
    if (grupo.grupo !== "PMOC") return grupo;
    const pmoc = grupo.modulos.find(mod => mod.key === "pmoc");
    if (!pmoc) return grupo;
    const acoes = pmoc.acoes ?? [];
    const operacao = acoes.filter(acao => ["pmoc.criar", "pmoc.editar", "pmoc.confirmar_execucao"].includes(acao.key));
    const smart = operacao.filter(acao => acao.key !== "pmoc.confirmar_execucao");
    const relatorios = acoes.filter(acao => ["pmoc.exportar_pdf", "pmoc.exportar_excel"].includes(acao.key));
    return {
      ...grupo,
      modulos: [
        { ...pmoc, acoes: acoes.filter(acao => acao.key !== "pmoc.confirmar_execucao") },
        { key: pmoc.key, label: "Gerenciar Operação", acoes: operacao },
        { key: pmoc.key, label: "Operação SMART", acoes: smart },
        { key: pmoc.key, label: "O.S. PMOC", acoes: relatorios },
        ...grupo.modulos.filter(mod => mod.key !== "pmoc").map(mod => mod.key === "pmoc_valores" ? { ...mod, label: "Valores PMOC" } : mod),
      ],
    };
  });
}

// Projeção visual: "Contratos" aparece como submenu de Clientes, reutilizando as chaves de clientes.
export function expandirSubmenuContratos(grupos: GrupoPermissao[]): GrupoPermissao[] {
  return grupos.map(g => {
    const idx = g.modulos.findIndex(m => m.key === "clientes" && m.label === "Clientes");
    if (idx < 0) return g;
    const clientes = g.modulos[idx];
    const acoes = clientes.acoes ?? [];
    const contratos = acoes.filter(a => ACOES_CONTRATOS.includes(a.key));
    if (!contratos.length) return g;
    const modulos = [...g.modulos];
    modulos.splice(idx, 1,
      { ...clientes, acoes: acoes.filter(a => !ACOES_CONTRATOS.includes(a.key)) },
      { key: clientes.key, label: "Clientes › Contratos", acoes: contratos },
    );
    return { ...g, modulos };
  });
}
