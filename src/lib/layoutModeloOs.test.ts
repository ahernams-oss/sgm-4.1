import { describe, expect, it } from "vitest";
import { opcoesLayoutOs, rotuloBarraBdiGeralOs, rotuloBdiOs, rotulosTotaisTabelaOs, rotuloTotalGeralOs, secoesImpressasOs, titulosQuadrosOs, usaLayoutFiocruz } from "./layoutModeloOs";

describe("usaLayoutFiocruz", () => {
  it("a cópia Modelo_JardimBotanico imprime no mesmo layout do Modelo_FioCruz", () => {
    expect(usaLayoutFiocruz("Modelo_FioCruz")).toBe(true);
    expect(usaLayoutFiocruz("Modelo_JardimBotanico")).toBe(true);
  });
  it("os demais modelos e cliente sem modelo ficam no layout padrão", () => {
    expect(usaLayoutFiocruz("Modelo_Saude")).toBe(false);
    expect(usaLayoutFiocruz("Modelo_Educação")).toBe(false);
    expect(usaLayoutFiocruz("")).toBe(false);
    expect(usaLayoutFiocruz(undefined)).toBe(false);
  });
});

describe("secoesImpressasOs", () => {
  const jb = opcoesLayoutOs("Modelo_JardimBotanico");
  const fio = opcoesLayoutOs("Modelo_FioCruz");

  it("Jardim Botânico sem lançamentos não imprime estoque nem eventuais e mantém o total geral", () => {
    expect(secoesImpressasOs({ ...jb, itensEstoque: 0, itensEventuais: 0 }))
      .toEqual({ estoque: false, eventuais: false, totalGeralAvulso: true });
  });
  it("Jardim Botânico imprime só o quadro que tem lançamento", () => {
    expect(secoesImpressasOs({ ...jb, itensEstoque: 2, itensEventuais: 0 }))
      .toEqual({ estoque: true, eventuais: false, totalGeralAvulso: false });
    expect(secoesImpressasOs({ ...jb, itensEstoque: 0, itensEventuais: 1 }))
      .toEqual({ estoque: false, eventuais: true, totalGeralAvulso: false });
  });
  it("O.S. em branco do Jardim Botânico mantém os quadros para preenchimento", () => {
    expect(secoesImpressasOs({ ...jb, emBranco: true, itensEstoque: 0, itensEventuais: 0 }))
      .toEqual({ estoque: true, eventuais: true, totalGeralAvulso: false });
  });
  it("FioCruz continua imprimindo os dois quadros vazios", () => {
    expect(secoesImpressasOs({ ...fio, itensEstoque: 0, itensEventuais: 0 }))
      .toEqual({ estoque: true, eventuais: true, totalGeralAvulso: false });
  });
  it("layout padrão não tem quadro de eventuais e mantém o de estoque", () => {
    expect(secoesImpressasOs({ ...opcoesLayoutOs("Modelo_Saude"), itensEstoque: 0, itensEventuais: 0 }))
      .toEqual({ estoque: true, eventuais: false, totalGeralAvulso: false });
  });
});

describe("rotuloBdiOs", () => {
  it("Jardim Botânico troca o texto da linha de BDI", () => {
    expect(rotuloBdiOs("Modelo_JardimBotanico")).toBe("DL (Desconto Concedido na Licitação)");
  });
  it("os demais modelos mantêm o texto de BDI", () => {
    for (const m of ["Modelo_FioCruz", "Modelo_Saude", "Modelo_Educação", ""])
      expect(rotuloBdiOs(m)).toBe("BDI (Benefícios e Despesas Indiretas)");
  });
});

describe("rotulosTotaisTabelaOs", () => {
  it("Jardim Botânico usa os textos próprios nos totais da tabela", () => {
    expect(rotulosTotaisTabelaOs("Modelo_JardimBotanico"))
      .toEqual({ totalItens: "TOTAL ITENS TABELA", totalComBdi: "TOTAL TABELA + DESCONTO" });
  });
  it("FioCruz e o layout padrão mantêm os textos atuais", () => {
    expect(rotulosTotaisTabelaOs("Modelo_FioCruz")).toEqual({ totalItens: "TOTAL MATERIAL SCO", totalComBdi: "TOTAL SCO + BDI" });
    expect(rotulosTotaisTabelaOs("Modelo_Saude")).toEqual({ totalItens: "TOTAL MATERIAL TABELA", totalComBdi: "TOTAL TABELA + BDI" });
  });
});

describe("rotuloTotalGeralOs", () => {
  it("Jardim Botânico imprime TOTAL no lugar de TOTAL GERAL", () => {
    expect(rotuloTotalGeralOs("Modelo_JardimBotanico")).toBe("TOTAL");
  });
  it("os demais modelos mantêm TOTAL GERAL", () => {
    for (const m of ["Modelo_FioCruz", "Modelo_Saude", ""]) expect(rotuloTotalGeralOs(m)).toBe("TOTAL GERAL");
  });
});

describe("titulosQuadrosOs", () => {
  it("Jardim Botânico identifica os três quadros como G1, G2 e G3", () => {
    expect(titulosQuadrosOs("Modelo_JardimBotanico")).toEqual({
      tabela: "Tabelas publicas - G1", estoque: "Materiais de Estoque - G2", eventuais: "Serviços Eventuais - G3",
    });
    expect(opcoesLayoutOs("Modelo_JardimBotanico").titulosQuadros.tabela).toBe("Tabelas publicas - G1");
  });
  it("os demais modelos mantêm os títulos atuais, sem título no quadro da tabela", () => {
    for (const m of ["Modelo_FioCruz", "Modelo_Saude", ""])
      expect(titulosQuadrosOs(m)).toEqual({ estoque: "Materiais de Estoque", eventuais: "Serviços Eventuais" });
  });
});

describe("rotuloBarraBdiGeralOs", () => {
  it("só o Jardim Botânico imprime a barra final com o BDI Geral", () => {
    expect(rotuloBarraBdiGeralOs("Modelo_JardimBotanico")).toBe("TOTAL (G1 + G2 + G3) + BDI");
    for (const m of ["Modelo_FioCruz", "Modelo_Saude", ""]) expect(rotuloBarraBdiGeralOs(m)).toBeUndefined();
  });
});
