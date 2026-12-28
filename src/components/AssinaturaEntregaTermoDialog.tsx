import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { assinarEntregaTermo } from "@/lib/termoFerramentas.functions";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  vinculoId: string | null;
  funcionarioNome: string;
  ferramentas: string[];
  responsavelNome: string;
  onAssinado: () => void;
}

export default function AssinaturaEntregaTermoDialog({ open, onOpenChange, vinculoId, funcionarioNome, ferramentas, responsavelNome, onAssinado }: Props) {
  const assinar = useServerFn(assinarEntregaTermo);
  const [aceite, setAceite] = useState(false);
  const [senha, setSenha] = useState("");
  const [salvando, setSalvando] = useState(false);

  const reset = () => { setSenha(""); setAceite(false); };

  const confirmar = async () => {
    if (!vinculoId) return;
    if (!aceite) { toast.error("Marque a declaração para assinar."); return; }
    if (!senha) { toast.error("Informe sua senha do SGM."); return; }
    setSalvando(true);
    try {
      const r = await assinar({ data: { vinculoId, senha, aceite: true } });
      if (!r.ok) { toast.error(r.erro); return; }
      toast.success("Entrega assinada.");
      onAssinado();
      onOpenChange(false);
      reset();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível assinar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Assinar como responsável pela entrega</DialogTitle>
          <DialogDescription>
            A assinatura fica em nome de {responsavelNome || "quem está logado"}, com confirmação de senha e código SHA-256.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border p-3 text-sm">
            <p className="font-medium mb-1">Entregue a {funcionarioNome}</p>
            <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
              {ferramentas.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </div>
          <div className="flex items-start gap-2 rounded-md border p-3">
            <Checkbox id="aceite-entrega-termo" checked={aceite} onCheckedChange={(v) => setAceite(v === true)} />
            <Label htmlFor="aceite-entrega-termo" className="text-sm font-normal leading-snug cursor-pointer">
              Declaro ter entregue as ferramentas/equipamentos acima ao funcionário, em perfeito estado de conservação e funcionamento.
            </Label>
          </div>
          <div>
            <Label htmlFor="senha-entrega-termo">Confirme sua senha do SGM</Label>
            <Input id="senha-entrega-termo" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={confirmar} disabled={salvando || !aceite}>
            {salvando && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Assinar entrega
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
