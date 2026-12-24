import { describe, expect, it } from "vitest";
import { anexoTemConteudo, localizarAnexoCompleto, preservarConteudoAnexos } from "./anexosCandidato";

const cheio = (nome: string, c = "QUJD") => ({ nome, tipo: "application/pdf", base64: `data:application/pdf;base64,${c}` });
const leve = (nome: string) => ({ nome, tipo: "application/pdf", base64: "", temAnexo: true });

describe("anexos do candidato", () => {
  it("anexo da lista leve não tem conteúdo para baixar", () => {
    expect(anexoTemConteudo(leve("cv.pdf"))).toBe(false);
    expect(anexoTemConteudo(cheio("cv.pdf"))).toBe(true);
  });

  it("salvar a edição não apaga o conteúdo de um currículo que veio só com o nome", () => {
    const salvos = [cheio("cv.pdf", "AAAA"), cheio("carta.pdf", "BBBB")];
    const novo = cheio("novo.pdf", "CCCC");
    expect(preservarConteudoAnexos([leve("cv.pdf"), leve("carta.pdf"), novo], salvos)).toEqual([...salvos, novo]);
  });

  it("anexo removido na edição continua removido", () => {
    expect(preservarConteudoAnexos([leve("carta.pdf")], [cheio("cv.pdf"), cheio("carta.pdf", "BBBB")])).toEqual([cheio("carta.pdf", "BBBB")]);
  });

  it("localiza o currículo completo pelo nome quando a posição mudou", () => {
    const lista = [cheio("a.pdf", "AAAA"), cheio("b.pdf", "BBBB")];
    expect(localizarAnexoCompleto(lista, 0, "b.pdf")).toEqual(lista[1]);
    expect(localizarAnexoCompleto(lista, 0, "x.pdf")).toBeNull();
  });
});
