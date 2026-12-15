import { describe, expect, it } from "vitest";
import { cargoTemAcessoTotal, PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO, temPermissao, temPermissaoNoModulo } from "./permissoes";

describe("restrições administrativas por cargo", () => {
  for (const cargo of ["Coordenador Tecnico Lasant", "Coordenador Técnico Lasant", "Coordenador Administrativo Lasant", "Gerente Executivo", "Gerente Executivo Lasant"]) {
    it(`${cargo} não acessa Usuários nem Perfis, mesmo com autorização`, () => {
      const permissoes = { "usuarios.editar": true, "perfis_acesso.editar": true };
      const total = cargoTemAcessoTotal(cargo);
      expect(temPermissao(total, permissoes, "usuarios.editar", cargo)).toBe(false);
      expect(temPermissao(total, permissoes, "perfis_acesso.editar", cargo)).toBe(false);
      expect(temPermissaoNoModulo(total, permissoes, "usuarios", cargo)).toBe(false);
      expect(temPermissaoNoModulo(total, permissoes, "perfis_acesso", cargo)).toBe(false);
    });
  }
});

describe("Gerencial exige perfil", () => {
  for (const modulo of ["os_mao_obra", "monitor_tv", "gerencial_dashboard", "gerencial_relatorios", "gerencial_multidim", "gerencial_mapa_clientes"]) {
    it(`${modulo} não é liberado automaticamente pelo cargo`, () => {
      expect(temPermissaoNoModulo(true, {}, modulo, "Diretor Geral Lasant")).toBe(false);
      expect(temPermissao(true, {}, `${modulo}.visualizar`, "Diretor Geral Lasant")).toBe(false);
      expect(temPermissaoNoModulo(true, { [`${modulo}.visualizar`]: true }, modulo)).toBe(true);
      expect(temPermissao(true, { [`${modulo}.visualizar`]: true }, `${modulo}.exportar_pdf`)).toBe(false);
    });
  }
  it("o submenu de mão de obra não libera o cadastro de clientes", () => {
    const permissoes = { "os_mao_obra.visualizar": true };
    expect(temPermissaoNoModulo(false, permissoes, "os_mao_obra")).toBe(true);
    expect(temPermissaoNoModulo(false, permissoes, "clientes")).toBe(false);
    expect(temPermissao(false, permissoes, "clientes.editar")).toBe(false);
    expect(temPermissao(false, permissoes, "os_mao_obra.aprovar")).toBe(false);
  });
  it("preserva acesso do Diretor à administração e dos coordenadores aos demais módulos", () => {
    expect(temPermissaoNoModulo(true, {}, "usuarios", "Diretor Geral Lasant")).toBe(true);
    expect(temPermissaoNoModulo(true, {}, "perfis_acesso", "Diretor Geral Lasant")).toBe(true);
    expect(temPermissao(true, {}, "cargos.editar", "Coordenador Tecnico Lasant")).toBe(true);
  });
});

describe("valor do orçamento antes do envio", () => {
  it("não é liberado automaticamente nem para cargo de acesso total", () => {
    expect(temPermissao(true, {}, PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO, "Diretor Geral Lasant")).toBe(false);
  });

  it("é liberado somente pela opção específica marcada no perfil", () => {
    expect(temPermissao(true, { [PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO]: true }, PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO, "Diretor Geral Lasant")).toBe(true);
    expect(temPermissao(false, { "solicitacao_servicos.editar": true }, PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO)).toBe(false);
  });
});
describe("Time compras", () => {
  it("libera abrir Fornecedores e cadastrar, sem liberar editar, excluir ou importar", async () => {
    const { permissoesComTimeCompras, temPermissao, temPermissaoNoModulo } = await import("@/lib/permissoes");
    const perms = permissoesComTimeCompras({ cotacoes: true }, true);
    expect(temPermissaoNoModulo(false, perms, "fornecedores")).toBe(true);
    expect(temPermissao(false, perms, "fornecedores.criar")).toBe(true);
    expect(temPermissao(false, perms, "fornecedores.editar")).toBe(false);
    expect(temPermissao(false, perms, "fornecedores.excluir")).toBe(false);
    expect(temPermissao(false, perms, "fornecedores.importar")).toBe(false);
    expect(temPermissao(false, perms, "clientes.criar")).toBe(false);
    expect(temPermissao(false, perms, "cotacoes")).toBe(true);
  });

  it("não libera nada quando a caixa está desmarcada", async () => {
    const { permissoesComTimeCompras, temPermissao } = await import("@/lib/permissoes");
    expect(temPermissao(false, permissoesComTimeCompras({}, false), "fornecedores.criar")).toBe(false);
    expect(temPermissao(false, permissoesComTimeCompras(null, undefined), "fornecedores")).toBe(false);
  });
});
