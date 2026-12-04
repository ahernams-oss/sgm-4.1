export interface CartaoCesta { codigo: string; controle: number; nome: string; local: string; dataRetirada: string; }

const PREFIXO = "SGM-CESTA:";

/** Conteúdo gravado no QR do cartão. */
export const conteudoQrCesta = (codigo: string) => `${PREFIXO}${codigo}`;

/** Extrai o código do cartão lido; retorna null quando o QR não é um cartão de cesta. */
export function codigoDoQr(texto: string): string | null {
  const t = texto.trim();
  if (!t.startsWith(PREFIXO)) return null;
  const c = t.slice(PREFIXO.length);
  return /^[0-9a-f]{32}$/.test(c) ? c : null;
}

function carregarImagem(src: string): Promise<string> {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d")?.drawImage(img, 0, 0); ok(c.toDataURL("image/png")); };
    img.onerror = falha;
    img.src = src;
  });
}

/** Gera PDF A4 com 4 cartões por página (2x2), no modelo Lasant. */
export async function gerarPdfCartoesCesta(cartoes: CartaoCesta[], campanha: string) {
  let logo: string | null = null;
  try { logo = await carregarImagem("/Logo_Lasant.png"); } catch { /* sem logo */ }
  const pdf = await criarPdfCartoesCesta(cartoes, campanha, logo);
  pdf.save(`cartoes-${campanha.replace(/\s+/g, "-")}.pdf`);
}

/** Shared renderer: no browser APIs; sending creates only the employee's card. */
export async function criarPdfCartoesCesta(cartoes: CartaoCesta[], campanha: string, logo: string | null = null, formatoIndividual = false) {
  const [{ jsPDF }, QR] = await Promise.all([import("jspdf"), import("qrcode")]);
  const individual = formatoIndividual && cartoes.length === 1;
  const pdf = new jsPDF({ unit: "mm", format: individual ? [114, 155] : "a4" });
  const W = 90, H = 135, X = [12, 108], Y = [10, 152];
  const azul: [number, number, number] = [27, 42, 74], ouro: [number, number, number] = [232, 168, 48];
  for (let i = 0; i < cartoes.length; i++) {
    const c = cartoes[i];
    if (!c) continue;
    if (i > 0 && i % 4 === 0) pdf.addPage();
    const x = X[i % 2] ?? 12, y = Y[Math.floor((i % 4) / 2)] ?? 10;
    pdf.setDrawColor(200); pdf.setLineDashPattern([1.5, 1.5], 0); pdf.rect(x, y, W, H); pdf.setLineDashPattern([], 0);
    pdf.setLineWidth(0.8); pdf.setDrawColor(...azul); pdf.line(x + W - 30, y + 5, x + W - 5, y + 5); pdf.line(x + W - 5, y + 5, x + W - 5, y + 25);
    pdf.line(x + 5, y + H - 5, x + 30, y + H - 5); pdf.line(x + 5, y + H - 5, x + 5, y + H - 25);
    pdf.setDrawColor(...ouro); pdf.line(x + W - 28, y + 8, x + W - 8, y + 8); pdf.line(x + 8, y + H - 8, x + 26, y + H - 8);
    pdf.setLineWidth(0.2);
    if (logo) pdf.addImage(logo, "PNG", x + 18, y + 9, 54, 16);
    else { pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.setTextColor(...azul); pdf.text("LASANT", x + W / 2, y + 21, { align: "center" }); }
    const qr = await QR.toDataURL(conteudoQrCesta(c.codigo), { margin: 1, width: 400, errorCorrectionLevel: "M" });
    pdf.addImage(qr, "PNG", x + 25, y + 29, 40, 40);
    pdf.setFontSize(7); pdf.setTextColor(120); pdf.text(campanha, x + W / 2, y + 73, { align: "center" });
    const campos: [string, string][] = [["Colaborador:", c.nome], ["Local de trabalho:", c.local], ["Data de retirada:", c.dataRetirada], ["Controle interno:", String(c.controle)]];
    let ty = y + 81;
    for (const [rot, val] of campos) {
      pdf.setTextColor(...azul); pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.text(rot, x + 10, ty);
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(40);
      const linhas = (pdf.splitTextToSize(val, W - 20) as string[]).slice(0, 2);
      pdf.text(linhas, x + 10, ty + 4.5);
      ty += 5 + linhas.length * 4.2 + 2;
    }
  }
  return pdf;
}
