import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCotacaoCompras, type CotacaoCompras } from "@/contexts/CotacaoComprasContext";
import { acaoRetornoCotacao } from "@/lib/retornoCotacao";
import { retornarCotacaoParaAprovacao } from "@/lib/retornoCotacao.functions";

interface Props {
  cotacao: CotacaoCompras | null;
  temOrdemCompra: boolean;
  podeRetornar: boolean;
  onClose: () => void;
}

const MOTIVO_MINIMO = 5;

export default function RetornoAprovacaoDialog({ cotacao, temOrdemCompra, podeRetornar, onClose }: Props) {
  const { solicitarRetornoAprovacao, registrarRetornoAprovacao } = useCotacaoCompras();
  const retornar = useServerFn(retornarCotacaoParaAprovacao);
  const { toast } = useToast();
  const [motivo, setMotivo] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cotacaoId = cotacao?.id ?? null;
  const solicitacao = cotacao?.retornoSolicitacao ?? null;
  useEffect(() => {
    setMotivo(solicitacao?.motivo ?? "");
    setSenha("");
    setErro("");
    // Reinicia somente ao abrir outra cotação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cotacaoId]);

  if (!cotacao) return null;
  const acao = acaoRetornoCotacao({ status: cotacao.status, temOrdemCompra, podeRetornar });
  const numero = `COT-${String(cotacao.numero).padStart(4, "0")}`;
  const motivoValido = motivo.trim().length >= MOTIVO_MINIMO;
  const jaSolicitado = acao === "solicitar" && !!solicitacao;

  const confirmar = async () => {
    if (!motivoValido) { setErro("Informe o motivo do retorno."); return; }
    setErro("");
    setEnviando(true);
    try {
      if (acao === "retornar") {
        if (!senha) { setErro("Informe sua senha para confirmar."); return; }
        const resultado = await retornar({ data: { cotacaoId: cotacao.id, senha, motivo: motivo.trim() } });
        if (!resultado.ok) { setErro(resultado.erro); return; }
        await registrarRetornoAprovacao(cotacao.id, motivo);
        toast({ title: `${numero} retornou para Aguardando Aprovação` });
        onClose();
      } else if (acao === "solicitar") {
        const salvo = await solicitarRetornoAprovacao(cotacao.id, motivo);
        if (!salvo) { setErro("Não foi possível registrar a solicitação. Tente novamente."); return; }
        toast({ title: "Solicitação de retorno registrada", description: "Um usuário autorizado precisa concluir o retorno com senha." });
        onClose();
      }
    } catch (e) {
      console.error("Erro no retorno da cotação:", e);
      setErro("Não foi possível concluir. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open onOpenChange={aberto => { if (!aberto && !enviando) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="h-5 w-5" />
            {acao === "retornar" ? "Retornar para Aguardando Aprovação" : "Solicitar retorno para Aprovação"}
          </DialogTitle>
          <DialogDescription>
            {acao === "retornar"
              ? `${numero} sairá de Revisão de Confirmação e voltará para Aguardando Aprovação. A requisição vinculada acompanha a mudança.`
              : acao === "solicitar"
                ? `Seu perfil não autoriza o retorno da ${numero}. A solicitação fica registrada na cotação até um usuário autorizado concluir com senha.`
                : `${numero} não pode mais retornar para aprovação.`}
          </DialogDescription>
        </DialogHeader>

        {acao !== "indisponivel" && (
          <div className="space-y-4">
            {solicitacao && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">
                  Solicitado por {solicitacao.solicitanteNome} em {format(new Date(solicitacao.em), "dd/MM/yyyy HH:mm")}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{solicitacao.motivo}</p>
              </div>
            )}
            {!jaSolicitado && (
              <div className="space-y-1.5">
                <Label htmlFor="retorno-motivo">Motivo do retorno *</Label>
                <Textarea id="retorno-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={1000} rows={3} placeholder="Explique por que a cotação precisa voltar para aprovação" />
              </div>
            )}
            {acao === "retornar" && (
              <div className="space-y-1.5">
                <Label htmlFor="retorno-senha">Sua senha de acesso *</Label>
                <Input id="retorno-senha" type="password" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void confirmar(); }} />
              </div>
            )}
            {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={enviando}>{jaSolicitado || acao === "indisponivel" ? "Fechar" : "Cancelar"}</Button>
          {acao !== "indisponivel" && !jaSolicitado && (
            <Button onClick={() => void confirmar()} disabled={enviando || !motivoValido || (acao === "retornar" && !senha)}>
              {enviando ? "Aguarde..." : acao === "retornar" ? "Confirmar retorno" : "Enviar solicitação"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
