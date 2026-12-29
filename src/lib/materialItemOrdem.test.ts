import { describe, expect, it } from "vitest";
import { materiaisPorItemOrdem, materialIdPorItemOrdem } from "./materialItemOrdem";

const reqs = [{ itens: [{ id: "item-1", materialId: "mat-1" }, { id: "item-2", materialId: "sumiu" }] }, { itens: null }];
const mats = [{ id: "mat-1", codigo: "002343" }];

describe("material do item da ordem de compra", () => {
  it("chega ao material pelo item da requisição", () => {
    const m = materiaisPorItemOrdem(reqs, mats);
    expect(m.get("item-1")?.codigo).toBe("002343");
    expect(m.get("mat-1")?.codigo).toBe("002343");
    expect(m.get("item-2")).toBeUndefined();
  });
  it("informa o id do material mesmo sem o cadastro carregado", () => {
    expect(materialIdPorItemOrdem(reqs).get("item-1")).toBe("mat-1");
  });
});
