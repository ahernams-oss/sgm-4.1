import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function useCongelarPrimeiraColuna(tela: "ss" | "os") {
  const chave = `sgm_${tela}_congelar_primeira_coluna`;
  const [congelada, setCongelada] = useState(false);
  useEffect(() => {
    try { setCongelada(localStorage.getItem(chave) === "true"); } catch { /* armazenamento indisponível */ }
  }, [chave]);
  const alterar = (valor: boolean) => {
    setCongelada(valor);
    try { localStorage.setItem(chave, String(valor)); } catch { /* armazenamento indisponível */ }
  };
  return { congelada, setCongelada: alterar };
}

export default function CongelarPrimeiraColuna({ id, checked, onChange }: { id: string; checked: boolean; onChange: (valor: boolean) => void }) {
  return (
    <div className="flex items-center gap-2 py-2">
      <Checkbox id={id} checked={checked} onCheckedChange={valor => onChange(valor === true)} />
      <Label htmlFor={id} className="cursor-pointer text-sm">Congelar primeira coluna</Label>
    </div>
  );
}