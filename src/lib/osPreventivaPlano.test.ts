import { describe, expect, it } from "vitest";
import { conclusaoOsPreventiva, materiaisOs, ordemPreventivaDaAtividade, prioridadeOs, separarPorOs } from "./osPreventivaPlano";

const plano = { titulo: "PREVENTIVA HOSPITAL DO ANDARAÍ", cliente_id: "c1", cliente_nome: "HOSPITAL DO ANDARAÍ" };
const item = { id: "i1", codigo: "LST1143", descricao: "Filtro", unidade: "un", valorUnitario: 1.33, quantidade: 48 };
const agora = new Date("2026-12-30T01:00:00Z"); // 29/12 às 22h no Brasil

describe("O.S. Preventiva do Plano de Manutenção", () => {
  it("gera a ordem do cliente do plano, do tipo Preventiva, com os itens e o BDI do contrato", () => {
    const os = ordemPreventivaDaAtividade({
      plano, bdi: 10.67, usuario: { id: "u1", nome: "Anselmo" }, agora,
      atividade: { id: "a1", descricao: "Troca de filtros", prioridade: "Alta", itens: [item], local_id: "l1", local_descricao: "Bloco A",
        setores: [{ pavimento_id: "p1", pavimento_descricao: "Térreo", setor_id: "s1", setor_descricao: "CTI" }] },
    });
    expect(os.cliente_id).toBe("c1");
    expect(os.tipo_os).toEqual({ cod: 2, descricao: "Preventiva", sigla: "P" });
    expect(os.situacao).toBe("Aberta");
    expect(os.bdi).toBe(10.67);
    expect(os.materiais).toEqual([{ ...item, valorTotal: 63.84 }]);
    expect(os.prioridade).toBe("B: URGENTE");
    expect([os.local_id, os.pavimento_id, os.setor_id, os.setor_descricao]).toEqual(["l1", "p1", "s1", "CTI"]);
    expect(os.data_inicio).toBe("2026-12-29");
  });

  it("com vários setores, lista todos na descrição e não escolhe um", () => {
    const os = ordemPreventivaDaAtividade({
      plano, bdi: 0, agora,
      atividade: { id: "a1", descricao: "Limpeza", proxima_execucao: "2027-01-10", setores: [
        { pavimento_id: "p1", pavimento_descricao: "Térreo", setor_id: "s1", setor_descricao: "CTI" },
        { pavimento_id: "p1", pavimento_descricao: "Térreo", setor_id: "s2", setor_descricao: "Farmácia" },
      ] },
    });
    expect(os.setor_id).toBe("");
    expect(os.setor_descricao).toBe("2 setores");
    expect(os.descricao_servicos).toContain("Setores: Térreo — CTI; Térreo — Farmácia");
    expect(os.data_inicio).toBe("2027-01-10");
  });

  it("converte a prioridade e ignora item sem quantidade", () => {
    expect(prioridadeOs("Crítica")).toBe("A: IMEDIATA");
    expect(prioridadeOs("Média")).toBe("C: NORMAL");
    expect(materiaisOs([{ ...item, quantidade: 0 }])).toEqual([]);
  });

  it("a execução leva as quantidades executadas e conclui só a O.S. ainda aberta", () => {
    const exec = { itens: [{ ...item, quantidadeExecutada: 40, valorTotal: 53.2 }], data: "2026-12-29", descricao: "Feito", usuario: "Kaio", agora };
    const patch = conclusaoOsPreventiva({ situacao: "Aberta", historico: [{ situacao: "Aberta" }] }, exec);
    expect(patch?.situacao).toBe("Executada");
    expect(patch?.materiais[0]).toMatchObject({ quantidade: 40, valorTotal: 53.2 });
    expect(patch?.historico).toHaveLength(2);
    expect(conclusaoOsPreventiva({ situacao: "Validada" }, exec)).toBeNull();
    expect(conclusaoOsPreventiva({ situacao: "Cancelada" }, exec)).toBeNull();
  });

  it("separa as atividades que já têm O.S. das que ainda precisam", () => {
    const r = separarPorOs([{ id: "a", os_id: "" }, { id: "b", os_id: "x" }, { id: "c" }]);
    expect(r.semOs.map(a => a.id)).toEqual(["a", "c"]);
    expect(r.comOs.map(a => a.id)).toEqual(["b"]);
  });
});
