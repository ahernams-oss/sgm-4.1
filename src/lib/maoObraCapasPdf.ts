import capa from '@/assets/fechamento-capa.jpg.asset.json';
import contracapa from '@/assets/fechamento-contracapa.jpg.asset.json';

export interface DadosCapaFechamento { cliente: string; contrato: string; periodo: string }
export interface DispostoCapa { linhas: string[]; corpo: number }

/** Campos da arte original (1491×1055): faixa de valores à direita de cada rótulo. */
const CAMPOS = {
  cliente: { x: 216, baseline: 465, largura: 446, tamanho: 21, entreLinhas: 27, maxLinhas: 2 },
  contrato: { x: 216, baseline: 538, largura: 446, tamanho: 21, entreLinhas: 27, maxLinhas: 1 },
  periodo: { x: 216, baseline: 587, largura: 446, tamanho: 21, entreLinhas: 27, maxLinhas: 1 },
} as const;

type Campo = (typeof CAMPOS)[keyof typeof CAMPOS];

/** Quebra o texto em linhas que caibam na largura informada, medindo em pixels da arte. */
function quebrarLinhas(texto: string, medir: (texto: string) => number, largura: number) {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    const candidata = atual ? `${atual} ${palavra}` : palavra;
    if (!atual || medir(candidata) <= largura) atual = candidata;
    else { linhas.push(atual); atual = palavra; }
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : [''];
}

/** Reduz o corpo até o texto caber no espaço, cortando com reticências se ainda não couber. */
export function disporCampoCapa(texto: string, campo: Campo, medir: (texto: string, corpo: number) => number): DispostoCapa {
  if (!texto.trim()) return { linhas: [], corpo: campo.tamanho };
  let corpo = campo.tamanho;
  let linhas = quebrarLinhas(texto, t => medir(t, corpo), campo.largura);
  while (linhas.length > campo.maxLinhas && corpo > 9) {
    corpo -= 1;
    linhas = quebrarLinhas(texto, t => medir(t, corpo), campo.largura);
  }
  if (linhas.length > campo.maxLinhas) {
    linhas = linhas.slice(0, campo.maxLinhas);
    let cortada = linhas[campo.maxLinhas - 1];
    while (cortada.length > 1 && medir(`${cortada}...`, corpo) > campo.largura) cortada = cortada.slice(0, -1);
    linhas[campo.maxLinhas - 1] = `${cortada.trim()}...`;
  }
  return { linhas, corpo };
}

/** Posição e corpo de cada valor impresso na capa, para os três campos do cabeçalho. */
export function disporCamposCapa(dados: DadosCapaFechamento, medir: (texto: string, corpo: number) => number) {
  return {
    cliente: disporCampoCapa(dados.cliente ?? '', CAMPOS.cliente, medir),
    contrato: disporCampoCapa(dados.contrato ?? '', CAMPOS.contrato, medir),
    periodo: disporCampoCapa(dados.periodo ?? '', CAMPOS.periodo, medir),
  };
}

/** Envolve o fechamento sem redesenhar suas páginas e imprime cliente, contrato e período na capa. */
export async function adicionarCapasFechamento(pdf: Blob, dados: DadosCapaFechamento): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const imagens = await Promise.all([capa, contracapa].map(async asset => {
    const url = asset.url;
    let resposta = await fetch(url).catch(() => null);
    if (!resposta?.ok) resposta = await fetch(url, { cache: 'reload' }).catch(() => null);
    if (!resposta?.ok) throw new Error('Não foi possível carregar a capa ou a contracapa. Tente preparar o relatório novamente.');
    return resposta.arrayBuffer();
  }));
  const original = await PDFDocument.load(await pdf.arrayBuffer());
  const doc = await PDFDocument.create();
  const primeira = original.getPage(0);
  const { width, height } = primeira.getSize();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  const cor = rgb(0.06, 0.07, 0.11);

  const adicionarArte = async (bytes: ArrayBuffer) => {
    const imagem = await doc.embedJpg(bytes);
    const pagina = doc.addPage([width, height]);
    const escala = Math.min(width / imagem.width, height / imagem.height);
    const w = imagem.width * escala, h = imagem.height * escala;
    const offX = (width - w) / 2, offTopo = (height - h) / 2;
    pagina.drawImage(imagem, { x: offX, y: (height - h) / 2, width: w, height: h });
    return { pagina, escala, offX, offTopo };
  };

  const arte = await adicionarArte(imagens[0]!);
  const medir = (texto: string, corpo: number) => fonte.widthOfTextAtSize(texto, corpo * arte.escala) / arte.escala;
  const imprimir = (texto: string, campo: Campo) => {
    const { linhas, corpo } = disporCampoCapa(texto, campo, medir);
    linhas.forEach((linha, i) => {
      const baseline = campo.baseline + i * campo.entreLinhas;
      arte.pagina.drawText(linha, {
        x: arte.offX + campo.x * arte.escala,
        y: height - (arte.offTopo + baseline * arte.escala),
        size: corpo * arte.escala,
        font: fonte,
        color: cor,
      });
    });
  };

  imprimir(dados.cliente ?? '', CAMPOS.cliente);
  imprimir(dados.contrato ?? '', CAMPOS.contrato);
  imprimir(dados.periodo ?? '', CAMPOS.periodo);

  const paginas = await doc.copyPages(original, original.getPageIndices());
  paginas.forEach(pagina => doc.addPage(pagina));
  await adicionarArte(imagens[1]!);
  return new Blob([await doc.save() as BlobPart], { type: 'application/pdf' });
}
