// Exporta um dashboard "como está na tela" para PDF: cada bloco da página
// (indicadores, gráficos, tabelas) vira uma imagem e é distribuído em páginas
// A4 paisagem. Blocos inteiros não são cortados; só quem é mais alto que uma
// página é fatiado.

export type FatiaBloco = { bloco: number; pagina: number; y: number; inicio: number; altura: number };

/** Distribui blocos (alturas na mesma unidade de `alturaUtil`) em páginas. */
export function paginarBlocos(alturas: number[], alturaUtil: number, espaco: number): FatiaBloco[] {
  const fatias: FatiaBloco[] = [];
  let pagina = 0;
  let y = 0;
  alturas.forEach((h, bloco) => {
    if (!(h > 0) || !(alturaUtil > 0)) return;
    if (h <= alturaUtil) {
      if (y > 0 && y + h > alturaUtil) { pagina++; y = 0; }
      fatias.push({ bloco, pagina, y, inicio: 0, altura: h });
      y += h + espaco;
      return;
    }
    if (y > 0) { pagina++; y = 0; }
    let inicio = 0;
    while (h - inicio > 1e-6) {
      const altura = Math.min(h - inicio, alturaUtil);
      fatias.push({ bloco, pagina, y: 0, inicio, altura });
      inicio += altura;
      if (h - inicio > 1e-6) pagina++;
      else y = altura + espaco;
    }
  });
  return fatias;
}

export function nomeArquivoDashboard(titulo: string, data = new Date()): string {
  const slug = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "dashboard";
  const dia = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
  return `${slug}_${dia}.pdf`;
}

const SELETOR_CABECALHO = "[data-dashboard-header], header";
const PIXEL_RATIO = 2;
const MARGEM = 10;
const TOPO = 24;
const RODAPE = 12;
const ESPACO = 4;

/** Blocos visíveis do dashboard, sem o cabeçalho (o PDF tem o seu próprio). */
export function blocosDoDashboard(raiz: HTMLElement): HTMLElement[] {
  return Array.from(raiz.children).filter((el): el is HTMLElement =>
    el instanceof HTMLElement && el.offsetHeight > 0 && el.offsetWidth > 0 &&
    !el.matches(SELETOR_CABECALHO) && el.dataset["exportIgnore"] !== "true");
}

const carregarImagem = (src: string) => new Promise<HTMLImageElement>((ok, erro) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => erro(new Error("Não foi possível preparar a imagem do dashboard."));
  img.src = src;
});

export async function gerarPdfDashboardVisual(raiz: HTMLElement, titulo: string, contexto?: string): Promise<Blob> {
  const blocos = blocosDoDashboard(raiz);
  if (!blocos.length) throw new Error("Nenhum conteúdo do dashboard para exportar.");
  const [{ toJpeg, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const fundo = getComputedStyle(document.body).backgroundColor;
  const backgroundColor = !fundo || fundo === "rgba(0, 0, 0, 0)" || fundo === "transparent" ? "#ffffff" : fundo;
  const fontEmbedCSS = await getFontEmbedCSS(raiz).catch(() => undefined);
  const filter = (node: Node) => !(node instanceof HTMLElement && node.dataset["exportIgnore"] === "true");

  const imagens: HTMLImageElement[] = [];
  for (const el of blocos) {
    const dataUrl = await toJpeg(el, { backgroundColor, pixelRatio: PIXEL_RATIO, quality: 0.92, filter, style: { margin: "0" }, ...(fontEmbedCSS ? { fontEmbedCSS } : {}) });
    imagens.push(await carregarImagem(dataUrl));
  }

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const larguraUtil = pw - MARGEM * 2;
  const alturaUtil = ph - TOPO - RODAPE;
  const larguraRaiz = Math.max(raiz.clientWidth, ...blocos.map(b => b.offsetWidth), 1);
  const mmPorPx = larguraUtil / larguraRaiz / PIXEL_RATIO;
  const fatias = paginarBlocos(imagens.map(i => i.height * mmPorPx), alturaUtil, ESPACO);
  const total = (fatias[fatias.length - 1]?.pagina ?? 0) + 1;
  const geradoEm = new Date().toLocaleString("pt-BR");

  for (let p = 0; p < total; p++) {
    if (p > 0) doc.addPage();
    doc.setFillColor(30, 58, 107); doc.rect(0, 0, pw, 18, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    doc.text(titulo, MARGEM, 8);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text([`Gerado em: ${geradoEm}`, contexto].filter(Boolean).join("  •  "), MARGEM, 14, { maxWidth: larguraUtil });
    doc.setTextColor(110); doc.setFontSize(7);
    doc.text("SGM Lasant", MARGEM, ph - 5);
    doc.text(`Página ${p + 1} de ${total}`, pw - MARGEM, ph - 5, { align: "right" });
  }

  for (const f of fatias) {
    const img = imagens[f.bloco];
    if (!img) continue;
    const alturaTotal = img.height * mmPorPx;
    const largura = img.width * mmPorPx;
    doc.setPage(f.pagina + 1);
    if (f.inicio === 0 && Math.abs(f.altura - alturaTotal) < 1e-6) {
      doc.addImage(img, "JPEG", MARGEM, TOPO + f.y, largura, f.altura);
      continue;
    }
    const canvas = document.createElement("canvas");
    const sy = Math.round(f.inicio / mmPorPx);
    const sh = Math.min(img.height - sy, Math.round(f.altura / mmPorPx));
    canvas.width = img.width; canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível preparar a imagem do dashboard.");
    ctx.drawImage(img, 0, sy, img.width, sh, 0, 0, img.width, sh);
    doc.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", MARGEM, TOPO + f.y, largura, sh * mmPorPx);
  }
  return doc.output("blob");
}
