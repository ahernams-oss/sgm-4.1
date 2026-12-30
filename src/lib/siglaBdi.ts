export const SIGLA_BDI = "BDI";
export const SIGLA_DESCONTO = "DCL";
export const SIGNIFICADO_DESCONTO = "(Desconto Concedido na Licitação)";

/** Percentual negativo é desconto da licitação: a tela mostra "DCL" no lugar de "BDI". Só muda o texto, nunca o cálculo. */
export const ehDescontoLicitacao = (percentual: unknown) => Number(percentual) < 0;
export const siglaBdi = (percentual: unknown) => (ehDescontoLicitacao(percentual) ? SIGLA_DESCONTO : SIGLA_BDI);
