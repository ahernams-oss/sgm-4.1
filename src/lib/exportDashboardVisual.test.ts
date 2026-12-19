import { describe, expect, it } from "vitest";
import { nomeArquivoDashboard, paginarBlocos } from "./exportDashboardVisual";

describe("paginarBlocos", () => {
  it("empilha na mesma página os blocos que cabem, com o espaço entre eles", () => {
    expect(paginarBlocos([40, 50], 176, 4)).toEqual([
      { bloco: 0, pagina: 0, y: 0, inicio: 0, altura: 40 },
      { bloco: 1, pagina: 0, y: 44, inicio: 0, altura: 50 },
    ]);
  });
  it("leva o bloco inteiro para a página seguinte em vez de cortá-lo", () => {
    expect(paginarBlocos([100, 100], 176, 4)[1]).toEqual({ bloco: 1, pagina: 1, y: 0, inicio: 0, altura: 100 });
  });
  it("fatia só o bloco mais alto que uma página e continua depois dele", () => {
    const f = paginarBlocos([30, 400, 20], 176, 4);
    expect(f.filter(x => x.bloco === 1)).toEqual([
      { bloco: 1, pagina: 1, y: 0, inicio: 0, altura: 176 },
      { bloco: 1, pagina: 2, y: 0, inicio: 176, altura: 176 },
      { bloco: 1, pagina: 3, y: 0, inicio: 352, altura: 48 },
    ]);
    expect(f[f.length - 1]).toEqual({ bloco: 2, pagina: 3, y: 52, inicio: 0, altura: 20 });
  });
  it("ignora blocos sem altura", () => {
    expect(paginarBlocos([0, 10], 176, 4)).toEqual([{ bloco: 1, pagina: 0, y: 0, inicio: 0, altura: 10 }]);
  });
});

describe("nomeArquivoDashboard", () => {
  it("usa o título sem acentos e a data local", () => {
    expect(nomeArquivoDashboard("Dashboard de Solicitações e OS", new Date(2026, 11, 19))).toBe("dashboard_de_solicitacoes_e_os_2026-12-19.pdf");
  });
});
