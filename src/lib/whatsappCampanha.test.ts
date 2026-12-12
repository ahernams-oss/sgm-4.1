import { describe, expect, it } from "vitest";
import { loteCampanhaWhatsApp } from "./whatsappCampanha";

describe("continuação das campanhas de WhatsApp", () => {
  it("processa um destinatário por chamada para caber a espera de até 180 s", () => {
    expect(loteCampanhaWhatsApp(10, 0)).toEqual({ inicio: 0, fim: 1, processados: 1, pendente: true });
  });

  it("continua do próximo destinatário salvo", () => {
    expect(loteCampanhaWhatsApp(10, 6)).toEqual({ inicio: 6, fim: 7, processados: 7, pendente: true });
  });

  it("conclui sem ultrapassar o total", () => {
    expect(loteCampanhaWhatsApp(9, 8)).toEqual({ inicio: 8, fim: 9, processados: 9, pendente: false });
  });

  it("conclui uma campanha sem destinatários", () => {
    expect(loteCampanhaWhatsApp(0, 0)).toEqual({ inicio: 0, fim: 0, processados: 0, pendente: false });
  });
});
