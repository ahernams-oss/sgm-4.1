import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { deliverFile } from '@/lib/downloadArquivo';
import { gerarRelatorioAba, type RelatorioAba, type CabecalhoRelatorio } from '@/lib/maoObraRelatoriosAbas';

/** Prepara os arquivos antes do clique de download, preservando a ativação do download no navegador. */
export default function ExportarRelatorioAba({ montar, cabecalho, nome }: { montar: () => RelatorioAba; cabecalho: CabecalhoRelatorio; nome: string }) {
  const [arquivos, setArquivos] = useState<{ pdf: Blob; excel: Blob } | null>(null);
  const [gerando, setGerando] = useState(false);
  const base = `${nome}_${cabecalho.competencia.slice(0, 7)}`;
  return <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 p-2">
    <span className="text-sm font-medium">Relatório desta aba</span>
    <Button size="sm" variant="outline" disabled={gerando} onClick={async () => { setGerando(true); try { setArquivos(await gerarRelatorioAba(montar(), cabecalho)); } catch { toast.error('Não foi possível preparar o relatório.'); } finally { setGerando(false); } }}>{gerando ? 'Preparando…' : 'Preparar PDF e Excel'}</Button>
    {arquivos && <><Button size="sm" onClick={() => deliverFile(arquivos.pdf, `${base}.pdf`)}>Baixar PDF</Button><Button size="sm" onClick={() => deliverFile(arquivos.excel, `${base}.xlsx`)}>Baixar Excel</Button></>}
  </div>;
}
