import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, Eye, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { abrirArquivoPrivado } from "@/lib/arquivoPrivado";
import { BUCKET_CERTIFICADOS, dataCertificado, type CertificadoFuncionario } from "@/lib/certificadosFuncionario";

/** Certificados que o funcionário anexou no Portal de RH; aqui são apenas consultados. */
export function CertificadosFuncionarioTab({ funcionarioId }: { funcionarioId?: string | undefined }) {
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const { data: certificados = [], isLoading, isError, refetch } = useQuery({
    enabled: !!funcionarioId,
    queryKey: ["funcionarios_certificados", funcionarioId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("funcionarios_certificados")
        .select("id, titulo, instituicao, carga_horaria, data_conclusao, arquivo_nome, arquivo_path, enviado_por, created_at")
        .eq("funcionario_id", funcionarioId).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as CertificadoFuncionario[];
    },
  });

  const abrir = async (c: CertificadoFuncionario, baixar: boolean) => {
    if (!c.arquivo_path) return;
    setAbrindo(c.id);
    try {
      const ok = await abrirArquivoPrivado(BUCKET_CERTIFICADOS, c.arquivo_path, c.arquivo_nome, baixar);
      if (!ok) toast.error("Não foi possível abrir o certificado.");
    } finally { setAbrindo(null); }
  };

  if (!funcionarioId) {
    return <p className="py-6 text-sm text-muted-foreground">Os certificados aparecem aqui depois que o funcionário é cadastrado e os anexa no Portal de RH.</p>;
  }

  return (
    <div className="space-y-3" data-testid="aba-certificados">
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-primary" />
        <h3 className="font-semibold">Certificados de cursos</h3>
        <span className="text-xs text-muted-foreground">Anexados pelo funcionário no Portal de RH</span>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {isError && (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          Não foi possível carregar os certificados.
          <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>Tentar novamente</Button>
        </div>
      )}
      {!isLoading && !isError && certificados.length === 0 && (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Este funcionário ainda não anexou certificados.
        </p>
      )}
      {certificados.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Curso</TableHead>
                <TableHead>Instituição</TableHead>
                <TableHead className="text-center">Carga horária</TableHead>
                <TableHead className="text-center">Conclusão</TableHead>
                <TableHead className="text-center">Enviado em</TableHead>
                <TableHead className="text-center">Arquivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificados.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.titulo}</TableCell>
                  <TableCell>{c.instituicao || "—"}</TableCell>
                  <TableCell className="text-center">{c.carga_horaria || "—"}</TableCell>
                  <TableCell className="text-center">{dataCertificado(c.data_conclusao)}</TableCell>
                  <TableCell className="text-center">{new Date(c.created_at).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                    <Button type="button" size="sm" variant="ghost" disabled={abrindo === c.id} onClick={() => abrir(c, false)} title={`Visualizar ${c.arquivo_nome}`}>
                      <Eye className="mr-1 h-4 w-4" />Ver
                    </Button>
                    <Button type="button" size="icon" variant="ghost" disabled={abrindo === c.id} onClick={() => abrir(c, true)} title="Baixar" aria-label={`Baixar ${c.arquivo_nome}`}>
                      <Download className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
