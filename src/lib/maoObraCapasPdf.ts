import capa from '@/assets/fechamento-capa.jpg.asset.json';
import contracapa from '@/assets/fechamento-contracapa.jpg.asset.json';

/** Envolve o fechamento sem redesenhar suas páginas nem aplicar cabeçalho sobre as artes. */
export async function adicionarCapasFechamento(pdf: Blob): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const imagens = await Promise.all([capa, contracapa].map(async asset => {
    const resposta = await fetch(asset.url);
    if (!resposta.ok) throw new Error('Não foi possível carregar a capa ou a contracapa. Tente preparar o relatório novamente.');
    return resposta.arrayBuffer();
  }));
  const original = await PDFDocument.load(await pdf.arrayBuffer());
  const doc = await PDFDocument.create();
  const primeira = original.getPage(0);
  const { width, height } = primeira.getSize();
  const adicionarArte = async (bytes: ArrayBuffer) => {
    const imagem = await doc.embedJpg(bytes);
    const pagina = doc.addPage([width, height]);
    const escala = Math.min(width / imagem.width, height / imagem.height);
    const w = imagem.width * escala, h = imagem.height * escala;
    pagina.drawImage(imagem, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h });
  };
  await adicionarArte(imagens[0]!);
  const paginas = await doc.copyPages(original, original.getPageIndices());
  paginas.forEach(pagina => doc.addPage(pagina));
  await adicionarArte(imagens[1]!);
  return new Blob([await doc.save() as BlobPart], { type: 'application/pdf' });
}