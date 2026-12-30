/** Modelos de O.S. que usam o layout FioCruz (sem bloco de fiscalização e com Serviços Eventuais). O layout é escolhido pelo nome do modelo. */
export const MODELO_FIOCRUZ = "Modelo_FioCruz";
export const MODELOS_LAYOUT_FIOCRUZ: readonly string[] = [MODELO_FIOCRUZ, "Modelo_JardimBotanico"];

export const usaLayoutFiocruz = (nomeModelo: string | null | undefined) =>
  MODELOS_LAYOUT_FIOCRUZ.includes((nomeModelo || "").trim());
