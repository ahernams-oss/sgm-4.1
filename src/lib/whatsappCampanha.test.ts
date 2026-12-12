import { describe, expect, it } from "vitest";
import { loteCampanhaWhatsApp } from "./whatsappCampanha";

describe("continuação das campanhas de WhatsApp", () => {
  it("processa no máximo dois destinatários por chamada", () => {
    expect(loteCampanhaWhatsApp(10, 0)).toEqual({ inicio: 0, fim: 2, processados: 2, pendente: true });
  });

  it("continua do próximo destinatário salvo", () => {
    expect(loteCampanhaWhatsApp(10, 6)).toEqual({ inicio: 6, fim: 8, processados: 8, pendente: true });
  });

  it("conclui sem ultrapassar o total", () => {
    expect(loteCampanhaWhatsApp(9, 8)).toEqual({ inicio: 8, fim: 9, processados: 9, pendente: false });
  });

  it("conclui uma campanha sem destinatários", () => {
    expect(loteCampanhaWhatsApp(0, 0)).toEqual({ inicio: 0, fim: 0, processados: 0, pendente: false });
  });
});
