import { describe, expect, it } from "vitest";
import { PERMISSAO_APROVAR_DOCUMENTOS } from "./documentosCandidato";
import { temPermissao, temPermissaoNoModulo } from "./permissoes";

describe("permissão de aprovar documentos do candidato", () => {
  it("perfil só com Processos Seletivos vê e baixa, mas não aprova nem reprova", () => {
    const perfil = { processos_seletivos: true };
    expect(temPermissaoNoModulo(false, perfil, "processos_seletivos")).toBe(true);
    expect(temPermissao(false, perfil, PERMISSAO_APROVAR_DOCUMENTOS)).toBe(false);
  });

  it("perfil com a caixa marcada aprova e reprova", () => {
    const perfil = { processos_seletivos: true, [PERMISSAO_APROVAR_DOCUMENTOS]: true };
    expect(temPermissao(false, perfil, PERMISSAO_APROVAR_DOCUMENTOS)).toBe(true);
  });
});
