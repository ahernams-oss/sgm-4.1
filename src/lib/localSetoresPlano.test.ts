import { describe, expect, it } from "vitest";
import { alternarSetor, resumoLocalSetores, setoresDoLocal, type SetorPlano } from "./localSetoresPlano";

const local = {
  id: "l1", descricao: "Prédio Principal",
  pavimentos: [
    { id: "p2", descricao: "2º Andar", ativo: true, setores: [{ id: "s3", descricao: "UTI", ativo: true }, { id: "s4", descricao: "Antigo", ativo: false }] },
    { id: "p1", descricao: "1º Andar", ativo: true, setores: [{ id: "s2", descricao: "Recepção", ativo: true }, { id: "s1", descricao: "Emergência", ativo: true }] },
    { id: "p3", descricao: "Anexo", ativo: false, setores: [{ id: "s5", descricao: "Depósito", ativo: true }] },
  ],
};
const uti: SetorPlano = { pavimento_id: "p2", pavimento_descricao: "2º Andar", setor_id: "s3", setor_descricao: "UTI" };

describe("local e setores da atividade do plano", () => {
  it("lista só setores ativos de pavimentos ativos, por pavimento e nome", () => {
    expect(setoresDoLocal(local).map(s => s.setor_descricao)).toEqual(["Emergência", "Recepção", "UTI"]);
  });
  it("mantém na lista o setor já gravado que foi desativado depois", () => {
    const antigo: SetorPlano = { pavimento_id: "p2", pavimento_descricao: "2º Andar", setor_id: "s4", setor_descricao: "Antigo" };
    expect(setoresDoLocal(local, [antigo]).map(s => s.setor_id)).toContain("s4");
  });
  it("sem local não há setores", () => {
    expect(setoresDoLocal(undefined)).toEqual([]);
  });
  it("marca vários setores e desmarca sem repetir", () => {
    const [emergencia] = setoresDoLocal(local);
    const dois = alternarSetor(alternarSetor([], uti), emergencia!);
    expect(dois.map(s => s.setor_id)).toEqual(["s3", "s1"]);
    expect(alternarSetor(dois, uti).map(s => s.setor_id)).toEqual(["s1"]);
  });
  it("resume local e setores para a lista de atividades", () => {
    expect(resumoLocalSetores("Prédio Principal", [uti])).toBe("Prédio Principal • 2º Andar — UTI");
    expect(resumoLocalSetores("Prédio Principal", [uti, { ...uti, setor_id: "s1" }])).toBe("Prédio Principal • 2 setores");
    expect(resumoLocalSetores("", [])).toBe("");
  });
});
