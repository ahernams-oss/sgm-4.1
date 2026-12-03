import { useEffect, useState } from "react";

/** Renderiza um PDF (blob URL) como imagens de página, sem depender do leitor de PDF do navegador. */
export default function VisualizadorPdf({ url }: { url: string }) {
  const [paginas, setPaginas] = useState<string[]>([]);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const dados = await (await fetch(url)).arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: dados }).promise;
        const imgs: string[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.6 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
          imgs.push(canvas.toDataURL("image/png"));
        }
        if (ativo) setPaginas(imgs);
      } catch (e) {
        console.error(e);
        if (ativo) setErro(true);
      }
    })();
    return () => { ativo = false; };
  }, [url]);

  if (erro) return <p className="text-sm text-destructive">Não foi possível exibir a visualização.</p>;
  if (!paginas.length) return <p className="text-sm text-muted-foreground">Gerando visualização...</p>;
  return (
    <div className="flex-1 overflow-y-auto rounded border bg-muted p-3 space-y-3">
      {paginas.map((src, i) => (
        <img key={i} src={src} alt={`Página ${i + 1}`} className="mx-auto w-full max-w-3xl bg-white shadow" />
      ))}
    </div>
  );
}
