import { describe, expect, it } from "vitest";
import { siglaBdi } from "./siglaBdi";

describe("siglaBdi", () => {
  it("BDI negativo aparece como DCL", () => {
    expect(siglaBdi(-25)).toBe("DCL");
    expect(siglaBdi("-0.5")).toBe("DCL");
  });
  it("BDI zero, positivo ou não informado continua BDI", () => {
    for (const v of [0, 24.14, "10", "", undefined, null]) expect(siglaBdi(v)).toBe("BDI");
  });
});
