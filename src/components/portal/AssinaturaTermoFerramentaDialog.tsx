import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, ShieldCheck } from "lucide-react";
import { portalCall } from "@/lib/portalClient";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  termoId: string | null;
  ferramentas: string[];
  onAssinado: (id: string, dados: { assinado_em: string; hash: string; ip?: string }) => void;
}

export default function AssinaturaTermoFerramentaDialog({ open, onOpenChange, termoId, ferramentas, onAssinado }: Props) {
  const [aceite, setAceite] = useState(false);
  const [senha, setSenha] = useState("");
  const [salvando, setSalvando] = useState(false);

  const reset = () => { setSenha(""); setAceite(false); };

  const confirmar = async () => {
    if (!termoId) return;
    if (!aceite) { toast.error("Marque o aceite para assinar eletronicamente."); return; }
    if (senha.length < 4) { toast.error("Informe sua senha do portal."); return; }
    setSalvando(true);
    try {
      const r = await portalCall<{ assinado_em: string; hash: string; ip?: string }>("assinar-termo-ferramenta", { id: termoId, senha, aceite: true });
      toast.success("Termo de responsabilidade assinado.");
      onAssinado(termoId, r);
      onOpenChange(false);
      reset();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Assinar termo de responsabilidade</DialogTitle>
          <DialogDescription>
            A assinatura é registrada com autenticação de senha e código SHA-256, conforme MP 2.200-2/2001.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border p-3 text-sm">
            <p className="font-medium mb-1">Ferramentas / equipamentos</p>
            <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
              {ferramentas.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </div>
          <div className="flex items-start gap-2 rounded-md border p-3">
            <Checkbox id="aceite-termo-ferramenta" checked={aceite} onCheckedChange={(v) => setAceite(v === true)} />
            <Label htmlFor="aceite-termo-ferramenta" className="text-sm font-normal leading-snug cursor-pointer">
              Declaro ter recebido as ferramentas/equipamentos acima em perfeito estado de conservação e funcionamento,
              li o Termo de Responsabilidade e concordo em assiná-lo eletronicamente.
            </Label>
          </div>
          <div>
            <Label htmlFor="senha-termo-ferramenta">Confirme sua senha do portal</Label>
            <Input id="senha-termo-ferramenta" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
          </div>
          <p className="text-xs text-muted-foreground">
            Serão registrados data/hora, endereço IP, dispositivo e um código de verificação SHA-256 exclusivo deste termo.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={confirmar} disabled={salvando || !aceite}>
            {salvando && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Assinar eletronicamente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
