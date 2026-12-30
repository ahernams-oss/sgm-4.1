/** O layout do PDF da O.S. é escolhido pelo nome do modelo vinculado ao cliente. */
export const MODELO_FIOCRUZ = "Modelo_FioCruz";
export const MODELO_JARDIM_BOTANICO = "Modelo_JardimBotanico";

/** Modelos que usam o layout FioCruz (sem bloco de fiscalização e com Serviços Eventuais). */
export const MODELOS_LAYOUT_FIOCRUZ: readonly string[] = [MODELO_FIOCRUZ, MODELO_JARDIM_BOTANICO];
/** Modelos que não imprimem "Materiais de Estoque" nem "Serviços Eventuais" quando não há lançamentos. */
export const MODELOS_OCULTAM_SECOES_VAZIAS: readonly string[] = [MODELO_JARDIM_BOTANICO];

const nome = (n: string | null | undefined) => (n || "").trim();

export const usaLayoutFiocruz = (nomeModelo: string | null | undefined) =>
  MODELOS_LAYOUT_FIOCRUZ.includes(nome(nomeModelo));

export const ocultaSecoesVazias = (nomeModelo: string | null | undefined) =>
  MODELOS_OCULTAM_SECOES_VAZIAS.includes(nome(nomeModelo));

export const ROTULO_BDI_PADRAO = "BDI (Benefícios e Despesas Indiretas)";
/** Texto da linha de BDI nos três quadros de valores (tabela, estoque e eventuais), por modelo. */
const ROTULOS_BDI: Record<string, string> = {
  [MODELO_JARDIM_BOTANICO]: "DL (Desconto Concedido na Licitação)",
};
export const rotuloBdiOs = (nomeModelo: string | null | undefined) => ROTULOS_BDI[nome(nomeModelo)] ?? ROTULO_BDI_PADRAO;

/** Textos das linhas de total do quadro de itens da tabela, por modelo; sem entrada, vale o texto do layout. */
const ROTULOS_TOTAIS_TABELA: Record<string, { totalItens: string; totalComBdi: string }> = {
  [MODELO_JARDIM_BOTANICO]: { totalItens: "TOTAL ITENS TABELA", totalComBdi: "TOTAL TABELA + DESCONTO" },
};
export function rotulosTotaisTabelaOs(nomeModelo: string | null | undefined) {
  return ROTULOS_TOTAIS_TABELA[nome(nomeModelo)]
    ?? (usaLayoutFiocruz(nomeModelo)
      ? { totalItens: "TOTAL MATERIAL SCO", totalComBdi: "TOTAL SCO + BDI" }
      : { totalItens: "TOTAL MATERIAL TABELA", totalComBdi: "TOTAL TABELA + BDI" });
}

export const ROTULO_TOTAL_GERAL_PADRAO = "TOTAL GERAL";
/** Texto da linha de total final da O.S., por modelo. */
export const rotuloTotalGeralOs = (nomeModelo: string | null | undefined) =>
  nome(nomeModelo) === MODELO_JARDIM_BOTANICO ? "TOTAL" : ROTULO_TOTAL_GERAL_PADRAO;

export interface TitulosQuadrosOs { tabela?: string; estoque: string; eventuais: string }
export const TITULOS_QUADROS_PADRAO: TitulosQuadrosOs = { estoque: "Materiais de Estoque", eventuais: "Serviços Eventuais" };
/** Títulos (cabeçalhos) dos quadros de valores, por modelo; sem título de tabela, o quadro de itens sai só com as colunas. */
const TITULOS_QUADROS: Record<string, TitulosQuadrosOs> = {
  [MODELO_JARDIM_BOTANICO]: { tabela: "Tabelas publicas - G1", estoque: "Materiais de Estoque - G2", eventuais: "Serviços Eventuais - G3" },
};
export const titulosQuadrosOs = (nomeModelo: string | null | undefined) => TITULOS_QUADROS[nome(nomeModelo)] ?? TITULOS_QUADROS_PADRAO;

/** Barra final com a soma dos grupos acrescida do "BDI Geral" do contrato; só os modelos listados a imprimem. */
const ROTULOS_BARRA_BDI_GERAL: Record<string, string> = {
  [MODELO_JARDIM_BOTANICO]: "TOTAL (G1 + G2 + G3) + BDI",
};
export const rotuloBarraBdiGeralOs = (nomeModelo: string | null | undefined): string | undefined => ROTULOS_BARRA_BDI_GERAL[nome(nomeModelo)];

/** Nos modelos com a barra final, o orçamento da SS segue a conta da O.S.: desconto/BDI do contrato e, depois, o BDI Geral. */
export const orcamentoSegueCalculoOs = (nomeModelo: string | null | undefined) => rotuloBarraBdiGeralOs(nomeModelo) !== undefined;

export const opcoesLayoutOs = (nomeModelo: string | null | undefined) => ({
  fiocruz: usaLayoutFiocruz(nomeModelo),
  ocultarSecoesVazias: ocultaSecoesVazias(nomeModelo),
  rotuloBdi: rotuloBdiOs(nomeModelo),
  rotulosTabela: rotulosTotaisTabelaOs(nomeModelo),
  rotuloTotalGeral: rotuloTotalGeralOs(nomeModelo),
  titulosQuadros: titulosQuadrosOs(nomeModelo),
  rotuloBarraBdiGeral: rotuloBarraBdiGeralOs(nomeModelo),
});

/**
 * Quais quadros de valores a O.S. imprime. A O.S. em branco mantém todos, para preenchimento manual.
 * Sem nenhum dos dois quadros, o TOTAL GERAL sai em linha própria logo abaixo dos itens de tabela.
 */
export function secoesImpressasOs(p: {
  ocultarSecoesVazias?: boolean; emBranco?: boolean; fiocruz?: boolean;
  itensEstoque: number; itensEventuais: number;
}) {
  const ocultar = !!p.ocultarSecoesVazias && !p.emBranco;
  const estoque = !ocultar || p.itensEstoque > 0;
  const eventuais = !!p.fiocruz && (!ocultar || p.itensEventuais > 0);
  return { estoque, eventuais, totalGeralAvulso: !estoque && !eventuais };
}
