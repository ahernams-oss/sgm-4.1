import type { jsPDF } from "jspdf";
import capaAsset from "@/assets/capa-relatorio-os.jpg.asset.json";
import capaMateriaisAsset from "@/assets/capa-materiais.jpg.asset.json";
import finalAsset from "@/assets/final-relatorio-os.jpg.asset.json";

async function loadImage(url: string): Promise<{ dataUrl: string; w: number; h: number } | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const b = await r.blob();
    const dataUrl = await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onloadend = () => resolve(fr.result as string);
      fr.readAsDataURL(b);
    });
    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 4, h: img.naturalHeight || 3 });
      img.onerror = () => resolve({ w: 4, h: 3 });
      img.src = dataUrl;
    });
    return { dataUrl, ...dims };
  } catch {
    return null;
  }
}

export interface CapaOSInfo {
  cliente?: string;
  contrato?: string;
  periodo?: string;
}

interface CapaOSOpcoes {
  obrigatoria?: boolean;
}

/**
 * Insere a capa (página 1) e a lâmina final de encerramento nos relatórios
 * de Ordens de Serviço. Deve ser chamada logo antes de doc.save().
 */
export async function adicionarCapaELaminaOS(doc: jsPDF, info: CapaOSInfo, opcoes: CapaOSOpcoes = {}) {
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  const capa = await loadImage(opcoes.obrigatoria ? capaMateriaisAsset.url : capaAsset.url);
  if (!capa && opcoes.obrigatoria) {
    throw new Error("Não foi possível carregar a capa. Tente gerar o PDF novamente.");
  }
  if (capa) {
    // A capa obrigatória dos materiais mantém o formato retrato da arte,
    // independentemente da orientação das tabelas nas páginas seguintes.
    if (opcoes.obrigatoria) {
      doc.addPage("a4", "p");
      doc.movePage(doc.getNumberOfPages(), 1);
    } else doc.insertPage(1);
    doc.setPage(1);
    const capaPw = doc.internal.pageSize.getWidth();
    const capaPh = doc.internal.pageSize.getHeight();
    const scale = Math.min(capaPw / capa.w, capaPh / capa.h);
    const coverW = capa.w * scale;
    const coverH = capa.h * scale;
    const coverX = (capaPw - coverW) / 2;
    const coverY = (capaPh - coverH) / 2;
    try { doc.addImage(capa.dataUrl, "JPEG", coverX, coverY, coverW, coverH); }
    catch {
      if (opcoes.obrigatoria) throw new Error("Não foi possível inserir a capa. Tente gerar o PDF novamente.");
    }

    doc.setTextColor(20, 33, 61);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(opcoes.obrigatoria ? 9 : Math.max(7, 10 * scale));

    const put = (text: string, imageX: number, imageY: number) => {
      if (!text) return;
      const largura = 380 * scale;
      if (opcoes.obrigatoria) {
        doc.setFontSize(9);
        const larguraTexto = doc.getTextWidth(text);
        if (larguraTexto > largura) doc.setFontSize(9 * largura * 0.98 / larguraTexto);
        doc.text(text, coverX + imageX * scale, coverY + imageY * scale);
        return;
      }
      doc.text(text, coverX + imageX * scale, coverY + imageY * scale, { maxWidth: largura });
    };

    // Coordenadas medidas sobre a capa (1055x1491): valores iniciam
    // logo após o rótulo, sobre a linha de preenchimento.
    put(info.cliente || "", 170, 609);
    put(info.contrato || "", 186, 668);
    put(info.periodo || "", 174, 727);

    doc.setTextColor(30, 30, 30);
  }

  const final = await loadImage(finalAsset.url);
  if (final) {
    if (opcoes.obrigatoria) doc.addPage("a4", "p");
    else doc.addPage();
    const finalPw = opcoes.obrigatoria ? doc.internal.pageSize.getWidth() : pw;
    const finalPh = opcoes.obrigatoria ? doc.internal.pageSize.getHeight() : ph;
    const scale = Math.min(finalPw / final.w, finalPh / final.h);
    const w = final.w * scale;
    const h = final.h * scale;
    try { doc.addImage(final.dataUrl, "JPEG", (finalPw - w) / 2, (finalPh - h) / 2, w, h); } catch { /* ignore */ }
  }
}
