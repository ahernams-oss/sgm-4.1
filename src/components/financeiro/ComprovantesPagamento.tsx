import { useId } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ACCEPT_COMPROVANTES, validarArquivosComprovantes, type ComprovantePagamento } from '@/lib/comprovantesPagamento';
import { linkComprovantePagamento } from '@/lib/pagamentoFaturamento.functions';
import { abrirCopiaMemoria, urlDeBase64 } from '@/lib/arquivoPrivado';

export function CampoComprovantesPagamento({ arquivos, onChange, existentes = 0, disabled = false }: { arquivos: File[]; onChange: (arquivos: File[]) => void; existentes?: number; disabled?: boolean }) {
  const id = useId();
  return <div className="space-y-2">
    <label htmlFor={id} className="field-label">Comprovantes de pagamento</label>
    <p className="text-xs text-muted-foreground">Até 3 anexos: PDF, Excel, Word ou imagem. Cada arquivo deve ser menor que 200 KB.</p>
    <Input id={id} type="file" multiple accept={ACCEPT_COMPROVANTES} disabled={disabled || arquivos.length + existentes >= 3} onChange={e => {
      try {
        const todos = [...arquivos, ...Array.from(e.target.files ?? [])];
        validarArquivosComprovantes(todos, existentes);
        onChange(todos);
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Comprovante inválido.'); }
      e.target.value = '';
    }} />
    {arquivos.length > 0 && <ul className="space-y-1" aria-label="Comprovantes selecionados">{arquivos.map((arquivo, i) => <li key={`${arquivo.name}-${i}`} className="flex items-center gap-2 text-sm">
      <span className="min-w-0 flex-1 break-words">{arquivo.name} ({(arquivo.size / 1024).toFixed(1)} KB)</span>
      <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label={`Remover comprovante ${arquivo.name}`} onClick={() => onChange(arquivos.filter((_, index) => index !== i))}>Remover</Button>
    </li>)}</ul>}
  </div>;
}

export function ListaComprovantesPagamento({ anexos = [], clienteId, contratoId, faturamentoId }: { anexos?: ComprovantePagamento[]; clienteId: string; contratoId: string; faturamentoId: string }) {
  const obterLink = useServerFn(linkComprovantePagamento);
  const download = useMutation({
    mutationFn: (path: string) => obterLink({ data: { clienteId, contratoId, faturamentoId, path } }),
    onSuccess: ({ base64, nome }) => {
      abrirCopiaMemoria(urlDeBase64(base64, nome), nome, true);
    },
    onError: error => toast.error(error instanceof Error ? error.message : 'Não foi possível baixar o comprovante.'),
  });
  if (!anexos.length) return null;
  return <ul aria-label="Comprovantes de pagamento salvos" className="space-y-1 mt-2">{anexos.map(anexo => <li key={anexo.path}>
    <Button type="button" size="sm" variant="link" className="h-auto p-0 text-xs whitespace-normal text-left" disabled={download.isPending} onClick={() => download.mutate(anexo.path)} aria-label={`Baixar comprovante ${anexo.nome}`}>{anexo.nome}</Button>
  </li>)}</ul>;
}
