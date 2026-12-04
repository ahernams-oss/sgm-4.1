import { describe, expect, it } from "vitest";
import { paginate } from "@/components/PaginationControls";

describe("paginação de Campanhas", () => {
  it("limita cada página a 20 cartões sem omitir registros", () => {
    const cartoes = Array.from({ length: 450 }, (_, i) => i + 1);
    const paginas = Array.from({ length: 23 }, (_, i) => paginate(cartoes, i + 1, 20));
    expect(paginas[0]?.paginated).toEqual(cartoes.slice(0, 20));
    expect(paginas[1]?.paginated).toEqual(cartoes.slice(20, 40));
    expect(paginas.every(p => p.paginated.length <= 20)).toBe(true);
    expect(paginas[22]?.paginated).toEqual(cartoes.slice(440));
    expect(paginas.flatMap(p => p.paginated)).toEqual(cartoes);
  });

  it("ajusta a página quando a lista diminui e aceita lista vazia", () => {
    expect(paginate([1, 2, 3], 23, 20)).toEqual({ paginated: [1, 2, 3], totalPages: 1, safePage: 1 });
    expect(paginate([], 23, 20)).toEqual({ paginated: [], totalPages: 1, safePage: 1 });
  });
});