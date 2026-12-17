import { describe, expect, it, vi } from "vitest";
import { drenarFila, enfileirar, situacaoEnvio, type LinhaFila } from "../filaWhatsapp";

const item = { telefone: "5521999999999", mensagem: "Olá", origem: "agendamento_candidato", referencia: "p:c" };
const linha = (p: Partial<LinhaFila>): LinhaFila => ({
  id: "1", origem: "agendamento_candidato", referencia: "p:c", status: "pendente",
  previsto_para: "2026-12-16T23:58:00Z", enviado_em: null, erro: null, ...p,
});

describe("fila de WhatsApp", () => {
  it("devolve a previsão de envio de cada mensagem sem esperar o envio", async () => {
    const invocar = vi.fn().mockResolvedValue({ data: { success: true, itens: [{ success: true, id: "1", previstoPara: "2026-12-16T23:58:00Z" }] }, error: null });
    expect(await enfileirar([item], invocar)).toEqual([{ success: true, id: "1", previstoPara: "2026-12-16T23:58:00Z" }]);
    expect(invocar).toHaveBeenCalledTimes(1);
    expect(invocar).toHaveBeenCalledWith({ acao: "enfileirar", itens: [item] });
  });
  it("informa a falha de cada item quando a fila não aceita", async () => {
    const invocar = vi.fn().mockResolvedValue({ data: null, error: { message: "Sem permissão" } });
    expect(await enfileirar([item, item], invocar)).toEqual([{ success: false, error: "Sem permissão" }, { success: false, error: "Sem permissão" }]);
  });
  it("envia uma por vez, aguarda o intervalo indicado e para quando a fila esvazia", async () => {
    const invocar = vi.fn()
      .mockResolvedValueOnce({ data: { success: true, processado: { id: "1", enviado: true } }, error: null })
      .mockResolvedValueOnce({ data: { success: true, esperaMs: 40_000 }, error: null })
      .mockResolvedValueOnce({ data: { success: true, processado: { id: "2", enviado: true } }, error: null })
      .mockResolvedValueOnce({ data: { success: true, vazia: true }, error: null });
    const dormir = vi.fn().mockResolvedValue(undefined);
    const aoMudar = vi.fn();
    await drenarFila(invocar, aoMudar, dormir);
    expect(invocar).toHaveBeenCalledTimes(4);
    expect(dormir).toHaveBeenCalledTimes(1);
    expect(dormir).toHaveBeenCalledWith(30_000);
    expect(aoMudar).toHaveBeenCalledTimes(3);
  });
  it("para sem insistir quando o servidor falha, deixando a mensagem na fila", async () => {
    const invocar = vi.fn().mockResolvedValue({ data: null, error: { message: "Erro 500" } });
    await drenarFila(invocar, vi.fn(), vi.fn());
    expect(invocar).toHaveBeenCalledTimes(1);
  });
  it("informa a perda de autorização sem confirmar ou repetir o envio", async () => {
    const invocar = vi.fn().mockResolvedValue({ data: { error: "Não autorizado" }, error: { message: "Não autorizado", status: 401 } });
    const aoMudar = vi.fn();
    expect(await drenarFila(invocar, aoMudar, vi.fn())).toEqual({
      tipo: "interrompida", autorizacao: true,
      erro: expect.stringContaining("Saia e entre novamente"),
    });
    expect(aoMudar).not.toHaveBeenCalled();
    expect(invocar).toHaveBeenCalledTimes(1);
  });
  it("retoma apenas o processamento após falha temporária, sem criar novas mensagens", async () => {
    const invocar = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { message: "Sem conexão" } })
      .mockResolvedValueOnce({ data: { success: true, processado: { id: "entrevistador", enviado: true } }, error: null })
      .mockResolvedValueOnce({ data: { success: true, vazia: true }, error: null });
    expect((await drenarFila(invocar)).tipo).toBe("interrompida");
    expect(await drenarFila(invocar)).toEqual({ tipo: "concluida" });
    expect(invocar.mock.calls.map(c => c[0])).toEqual([
      { acao: "processar" }, { acao: "processar" }, { acao: "processar" },
    ]);
  });
  it("mostra previsão enquanto aguarda e só confirma com o envio registrado", () => {
    expect(situacaoEnvio(linha({}))).toEqual({ tipo: "fila", previsao: "2026-12-16T23:58:00Z" });
    expect(situacaoEnvio(linha({ status: "enviando" }), "2026-12-01T10:00:00Z").tipo).toBe("fila");
    expect(situacaoEnvio(linha({ status: "enviado", enviado_em: "2026-12-16T23:58:10Z" }))).toEqual({ tipo: "enviado", em: "2026-12-16T23:58:10Z" });
    expect(situacaoEnvio(linha({ status: "falhou", erro: "Número inválido" }))).toEqual({ tipo: "falhou", erro: "Número inválido" });
    expect(situacaoEnvio(linha({ status: "cancelado" })).tipo).toBe("falhou");
  });
  it("sem registro na fila, usa a confirmação antiga do cadastro", () => {
    expect(situacaoEnvio(undefined, "2026-12-01T10:00:00Z")).toEqual({ tipo: "enviado", em: "2026-12-01T10:00:00Z" });
    expect(situacaoEnvio(undefined, "")).toEqual({ tipo: "nenhum" });
  });
});
