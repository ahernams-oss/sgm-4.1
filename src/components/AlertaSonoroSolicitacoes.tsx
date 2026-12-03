import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { novasUrgentes, snapshotUrgentes, urgentesEmAberto, INTERVALO_ALERTA_SONORO } from "@/lib/alertaSonoroSS";
import type { SolicitacaoServico } from "@/contexts/SolicitacoesServicosContext";

interface Props {
  solicitacoes: SolicitacaoServico[];
  clienteId: string;
  liberado: boolean;
  pronto: boolean;
  refresh: () => Promise<void>;
}

function tocar(contexto: AudioContext) {
  const inicio = contexto.currentTime;
  [0, 0.3, 0.6].forEach(atraso => {
    const oscilador = contexto.createOscillator();
    const ganho = contexto.createGain();
    oscilador.frequency.value = 880;
    ganho.gain.setValueAtTime(0, inicio + atraso);
    ganho.gain.linearRampToValueAtTime(0.15, inicio + atraso + 0.02);
    ganho.gain.linearRampToValueAtTime(0, inicio + atraso + 0.22);
    oscilador.connect(ganho);
    ganho.connect(contexto.destination);
    oscilador.onended = () => { oscilador.disconnect(); ganho.disconnect(); };
    oscilador.start(inicio + atraso);
    oscilador.stop(inicio + atraso + 0.24);
  });
}

export default function AlertaSonoroSolicitacoes({ solicitacoes, clienteId, liberado, pronto, refresh }: Props) {
  const [ativo, setAtivo] = useState(false);
  const [ativando, setAtivando] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const anterior = useRef<Map<string, boolean> | null>(null);
  const atualizar = useRef(refresh);
  atualizar.current = refresh;
  const dados = useRef(solicitacoes);
  dados.current = solicitacoes;
  const cliente = useRef(clienteId);
  cliente.current = clienteId;

  useEffect(() => () => { void audio.current?.close(); }, []);
  useEffect(() => {
    if (!liberado) setAtivo(false);
  }, [liberado]);

  const avisar = useCallback((lista: SolicitacaoServico[], titulo: string) => {
    toast.warning(lista.length === 1 ? titulo : `${lista.length} ${titulo}`, {
      description: lista.map(s => `SS ${s.numero} — ${s.clienteNome}`).join("; "),
      duration: 12000,
    });
    const contexto = audio.current;
    if (!contexto) return;
    void contexto.resume().then(() => {
      if (contexto.state !== "running") throw new Error("Som suspenso");
      tocar(contexto);
    }).catch(() => {
      setAtivo(false);
      toast.warning("O navegador pausou o som. Ative o som novamente.");
    });
  }, []);

  useEffect(() => {
    if (!ativo || !liberado) { anterior.current = null; return; }
    const novas = novasUrgentes(anterior.current, solicitacoes, clienteId);
    anterior.current = snapshotUrgentes(solicitacoes);
    if (!novas.length) return;
    avisar(novas, "solicitação urgente");
  }, [ativo, liberado, solicitacoes, clienteId, avisar]);

  useEffect(() => {
    if (!ativo || !liberado) return;
    const timer = setInterval(() => {
      const emAberto = urgentesEmAberto(dados.current, cliente.current);
      if (emAberto.length) avisar(emAberto, "solicitação urgente em aberto");
    }, INTERVALO_ALERTA_SONORO);
    return () => clearInterval(timer);
  }, [ativo, liberado, avisar]);

  useEffect(() => {
    if (!ativo || !liberado) return;
    let encerrado = false;
    let timer: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      try { await atualizar.current(); }
      catch {
        if (!encerrado) toast.warning("Não foi possível atualizar as solicitações urgentes.");
      }
      if (!encerrado) timer = setTimeout(() => { void consultar(); }, 15000);
    };
    timer = setTimeout(() => { void consultar(); }, 15000);
    return () => { encerrado = true; clearTimeout(timer); };
  }, [ativo, liberado]);

  const alternar = async () => {
    if (ativo) { setAtivo(false); void audio.current?.suspend(); return; }
    setAtivando(true);
    try {
      if (!window.AudioContext) throw new Error("Áudio indisponível");
      const contexto = audio.current ?? new AudioContext();
      audio.current = contexto;
      await contexto.resume();
      if (contexto.state !== "running") throw new Error("Áudio bloqueado");
      tocar(contexto);
      anterior.current = snapshotUrgentes(solicitacoes);
      setAtivo(true);
    } catch {
      toast.error("Não foi possível ativar o som. Confira as permissões de áudio do navegador.");
    } finally { setAtivando(false); }
  };

  return <Button variant={ativo ? "default" : "outline"} aria-pressed={ativo}
    disabled={!liberado || (!ativo && !pronto) || ativando} onClick={() => { void alternar(); }}
    title={!liberado ? "Selecione um filtro e aguarde o carregamento" : "Alertas de solicitações urgentes a cada 3 minutos"}>
    {ativo ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}
    {ativando ? "Ativando som…" : ativo ? "Som ativado" : "Ativar som"}
  </Button>;
}
