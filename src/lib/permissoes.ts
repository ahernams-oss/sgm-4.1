// Regra de permissão do SGM, a mesma no navegador (usePermissao, AuthContext) e nas
// funções de servidor (src/lib/edge/permissao.ts). Mudou aqui, muda nos dois lados.

export type Permissoes = Record<string, boolean>;

export const PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO = "solicitacao_servicos.visualizar_valor_antes_envio";

// Cargos com acesso total ao sistema (o banco usa a mesma lista em sgm_cargo_acesso_total)
export const CARGO_DIRETOR_GERAL = "diretor geral lasant";
export const CARGOS_ACESSO_TOTAL = [
  CARGO_DIRETOR_GERAL,
  "gerente executivo lasant",
  "coordenador administrativo lasant",
  "coordenador técnico lasant",
  "coordenador tecnico lasant",
];

export function normalizarCargo(nomeCargo: string | null | undefined): string {
  return (nomeCargo || "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function cargoTemAcessoTotal(nomeCargo: string | null | undefined): boolean {
  return CARGOS_ACESSO_TOTAL.includes(normalizarCargo(nomeCargo));
}

export function cargoEhDiretorGeral(nomeCargo: string | null | undefined): boolean {
  return normalizarCargo(nomeCargo) === CARGO_DIRETOR_GERAL;
}

// Cargos que editam Requisição de Pessoal em qualquer status (o banco usa a mesma lista em pode_editar_rp_qualquer_status)
export function cargoEditaRpQualquerStatus(nomeCargo: string | null | undefined): boolean {
  return [CARGO_DIRETOR_GERAL, "coordenador administrativo lasant"].includes(normalizarCargo(nomeCargo));
}

export function cargoRestritoAdministracao(nomeCargo: string | null | undefined): boolean {
  return [
    "coordenador técnico lasant", "coordenador tecnico lasant",
    "coordenador administrativo lasant", "gerente executivo lasant", "gerente executivo",
  ].includes(normalizarCargo(nomeCargo));
}

export function moduloExigePerfil(chave: string): boolean {
  if (chave === PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO) return true;
  const modulo = chave.split(".")[0];
  return modulo === "mao_obra" || modulo === "os_mao_obra" || modulo === "monitor_tv" || modulo === "painel_smart_ssos" || modulo === "aprovacao_smart" || modulo.startsWith("gerencial_");
}

function administracaoBloqueada(nomeCargo: string | null | undefined, chave: string): boolean {
  return cargoRestritoAdministracao(nomeCargo) && ["usuarios", "perfis_acesso"].includes(chave.split(".")[0]);
}

/** Ação exata do perfil (ex.: "usuarios.editar"). Acesso total libera tudo. */
export function temPermissao(
  acessoTotal: boolean,
  permissoes: Permissoes | null | undefined,
  chave: string,
  nomeCargo?: string | null,
): boolean {
  if (administracaoBloqueada(nomeCargo, chave)) return false;
  if (acessoTotal && !moduloExigePerfil(chave)) return true;
  return !!permissoes?.[chave];
}

/**
 * Qualquer permissão do módulo (chave exata ou qualquer subchave começando com `${prefixo}.`).
 * É o que decide se o item de menu e a rota aparecem.
 */
export function temPermissaoNoModulo(
  acessoTotal: boolean,
  permissoes: Permissoes | null | undefined,
  prefixo: string,
  nomeCargo?: string | null,
): boolean {
  if (administracaoBloqueada(nomeCargo, prefixo)) return false;
  if (acessoTotal && !moduloExigePerfil(prefixo)) return true;
  const perms = permissoes || {};
  if (perms[prefixo]) return true;
  const dot = `${prefixo}.`;
  for (const k of Object.keys(perms)) {
    if (perms[k] && k.startsWith(dot)) return true;
  }
  return false;
}

/**
 * "Time compras" é marcado no cadastro do usuário e libera somente abrir a tela de
 * Fornecedores e cadastrar fornecedor. O banco aplica a mesma lista em sgm_tem_permissao.
 */
export const PERMISSOES_TIME_COMPRAS = ["fornecedores", "fornecedores.criar"] as const;

export function permissoesComTimeCompras(
  permissoes: Permissoes | null | undefined,
  timeCompras: boolean | null | undefined,
): Permissoes {
  const base = permissoes ?? {};
  if (timeCompras !== true) return base;
  const liberadas: Permissoes = { ...base };
  for (const chave of PERMISSOES_TIME_COMPRAS) liberadas[chave] = true;
  return liberadas;
}
