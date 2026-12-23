import { describe, expect, it, vi } from "vitest";
import { emSegundoPlano } from "../edge/segundoPlano";

describe("tarefa em segundo plano", () => {
  it("não espera a tarefa terminar para devolver o controle", async () => {
    let terminou = false;
    let liberar!: () => void;
    emSegundoPlano("teste", () => new Promise<void>(r => { liberar = () => { terminou = true; r(); }; }));
    await Promise.resolve();
    expect(terminou).toBe(false);
    liberar();
    await new Promise(r => setTimeout(r, 0));
    expect(terminou).toBe(true);
  });

  it("uma falha da tarefa não vira erro para quem chamou", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => emSegundoPlano("teste", async () => { throw new Error("sem WhatsApp"); })).not.toThrow();
    await new Promise(r => setTimeout(r, 0));
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });
});
