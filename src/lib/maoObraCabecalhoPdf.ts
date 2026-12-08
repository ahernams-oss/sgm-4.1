import type { jsPDF } from 'jspdf';
import { addHeader, addFooter } from './gerarRelatorioEstoque';

export interface CabecalhoMaoObraPdf { titulo: string; contrato: string; cliente: string; detalhe: string }

/** Reserva a mesma área em todas as páginas, inclusive continuações de tabelas. */
export function inicioConteudoMaoObra(doc: jsPDF, h: CabecalhoMaoObraPdf) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const linhas = doc.splitTextToSize(`${h.cliente}\n${h.detalhe}`, doc.internal.pageSize.getWidth() - 28) as string[];
  return 44 + linhas.length * 4;
}

export async function finalizarPdfMaoObra(doc: jsPDF, h: CabecalhoMaoObraPdf) {
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    await addHeader(doc, { title: h.titulo, subtitle: `Contrato ${h.contrato}`, filters: `${h.cliente}\n${h.detalhe}` });
  }
  addFooter(doc);
}