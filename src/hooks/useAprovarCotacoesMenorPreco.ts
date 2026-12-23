import { useCallback, useState } from "react";
import { useCotacaoCompras, type CotacaoCompras, type ItemVencedor } from "@/contexts/CotacaoComprasContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { usePedidoCompra, type PedidoCompra } from "@/contexts/PedidoCompraContext";
import { useClientes } from "@/contexts/ClientesContext";
import { useAuth } from "@/contexts/AuthContext";
import { useCargos } from "@/contexts/CargosContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { usePcAssinaturas } from "@/contexts/PcAssinaturasContext";
import { useLimiteAprovacao } from "@/hooks/useLimiteAprovacao";
import { usePermissao } from "@/hooks/usePermissao";
import { useToast } from "@/hooks/use-toast";
import { gerarHashPc } from "@/lib/assinaturaHashPc";
import { obterIpOrigem } from "@/lib/assinaturaHashOs";
import { notificarCompras, formatarPrioridade, formatarDataHora, formatarData, formatarPedido } from "@/lib/notificacoesCompras";
import { notificarPedidoGrupo } from "@/lib/notificacaoPedidoCompra";
import { supabase } from "@/integrations/supabase/client";
import type { PreviaMenorPreco } from "@/lib/aprovacaoMenorPreco";

export type PreviaCotacao = PreviaMenorPreco<CotacaoCompras>;
export type EtapaCodigo = "idle" | "sending" | "await" | "verifying";
export type ResultadoAprovacao =
  | { status: "codigo" }
  | { status: "bloqueado" }
  | { status: "feito"; aprovadas: number; pedidos: number };

interface Opcoes {
  /** Texto gravado como justificativa da escolha na cotação. */
  justificativa: string;
  /** Complemento do histórico da requisição, ex.: "aprovação em lote — menor preço". */
  origem: string;
  /** Permissão extra exigida além de finalizar cotação (ex.: a da Aprovação SMART). */
  permissaoExtra?: string;
}

const PROPOSITO_CODIGO = "aprovacao_lote_cotacoes";

/**
 * Aprovação de cotações pelo menor preço de cada item: confere permissão e limite,
 * confirma por código no WhatsApp, emite e assina as ordens de compra e avisa o grupo.
 * Compartilhado pela Aprovação em Lote e pela Aprovação SMART.
 */
export function useAprovarCotacoesMenorPreco({ justificativa, origem, permissaoExtra }: Opcoes) {
  const { aprovarCotacao, concluirRevisaoConfirmacao } = useCotacaoCompras();
  const { requisicoes, updateStatus } = useRequisicaoCompras();
  const { addPedido } = usePedidoCompra();
  const { clientes } = useClientes();
  const { usuarioLogado } = useAuth();
  const { cargos } = useCargos();
  const { podeAprovar } = useLimiteAprovacao();
  const { tem } = usePermissao();
  const { registrar: registrarAssinaturaPc } = usePcAssinaturas();
  const { empresa } = useEmpresa();
  const { toast } = useToast();

  const [processing, setProcessing] = useState(false);
  const [otpStep, setOtpStep] = useState<EtapaCodigo>("idle");
  const [otpCode, setOtpCode] = useState("");
  const [otpTelefone, setOtpTelefone] = useState("");
  const [otpError, setOtpError] = useState("");

  const podeAprovarCot = tem("cotacoes.status.finalizada") && (!permissaoExtra || tem(permissaoExtra));

  const assinarPedido = useCallback(async (pedido: PedidoCompra) => {
    if (!usuarioLogado) return;
    try {
      const hash = await gerarHashPc(pedido);
      const ip = await obterIpOrigem();
      const cargo = cargos.find(c => c.id === usuarioLogado.cargoId);
      await registrarAssinaturaPc({
        pedido_id: pedido.id,
        pedido_numero: pedido.numero,
        papel: "aprovador",
        signatario_user_id: usuarioLogado.id,
        signatario_nome: usuarioLogado.nome,
        signatario_email: usuarioLogado.email,
        signatario_cargo: cargo?.nome || "",
        signatario_matricula: usuarioLogado.matricula || "",
        hash_documento: hash,
        ip_origem: ip,
        user_agent: navigator.userAgent,
      });
    } catch (e) { console.error("Falha ao assinar PC:", e); }
  }, [usuarioLogado, cargos, registrarAssinaturaPc]);

  const notificarCliente = (reqId: string) => {
    const r = requisicoes.find(x => x.id === reqId);
    if (!r) return;
    const cli = clientes.find(c => c.id === r.centroCusto);
    if (!cli?.grupoWhatsapp) return;
    notificarCompras({
      jid: cli.grupoWhatsapp,
      clienteNome: cli.nome,
      pedido: formatarPedido(r.numero, r.dataCriacao),
      statusLabel: "APROVADA - PEDIDO EMITIDO (COMPRADO)",
      dataSolicitacao: formatarDataHora(r.dataCriacao),
      dataExtraLabel: "Data da aprovação",
      dataExtraValor: formatarDataHora(new Date().toISOString()),
      solicitante: r.solicitante,
      prioridade: formatarPrioridade(r.urgencia),
      obs: r.justificativa,
      entregaPrevista: r.prazoDesejado ? formatarData(r.prazoDesejado) : undefined,
    });
  };

  const notificarPedidoNoGrupo = async (pedido: PedidoCompra, reqId: string) => {
    const r = requisicoes.find(x => x.id === reqId);
    const cli = r ? clientes.find(c => c.id === r.centroCusto) : null;
    if (!cli?.grupoWhatsapp) return;
    await notificarPedidoGrupo({
      jid: cli.grupoWhatsapp,
      clienteNome: cli.nome,
      pedido,
      empresa,
      fornecedor: clientes.find(c => c.id === pedido.fornecedorId) || null,
      autorizadoPor: usuarioLogado?.nome || "",
      // Nesta tela quem aprova a cotação é quem emite a ordem.
      aprovacao: usuarioLogado?.nome ? { nome: usuarioLogado.nome, em: new Date().toISOString() } : null,
    });
  };

  const enviarOtp = async () => {
    if (!usuarioLogado?.id) { toast({ title: "Usuário não identificado.", variant: "destructive" }); return; }
    setOtpError("");
    setOtpStep("sending");
    try {
      const { data, error } = await supabase.functions.invoke("mfa-send-otp", {
        body: { usuario_id: usuarioLogado.id, purpose: PROPOSITO_CODIGO },
      });
      if (error || !data?.success) {
        setOtpStep("idle");
        setOtpError(data?.error || error?.message || "Falha ao enviar código.");
        return;
      }
      setOtpTelefone(data.telefone_mascarado || "");
      setOtpCode("");
      setOtpStep("await");
      toast({ title: "Código enviado por WhatsApp." });
    } catch (e: unknown) {
      setOtpStep("idle");
      setOtpError(e instanceof Error ? e.message : "Falha ao enviar código.");
    }
  };

  const total = (selecionados: PreviaCotacao[]) => selecionados.reduce((s, p) => s + p.totalCotacao, 0);

  /** Confere permissão e limite e dispara o código; devolve true quando a confirmação pode abrir. */
  const iniciar = (selecionados: PreviaCotacao[]): boolean => {
    if (!podeAprovarCot) { toast({ title: "Você não possui permissão para aprovar cotações.", variant: "destructive" }); return false; }
    if (selecionados.length === 0) return false;
    if (!podeAprovar(total(selecionados), "compras")) return false;
    setOtpStep("idle");
    setOtpCode("");
    setOtpError("");
    void enviarOtp();
    return true;
  };

  const executar = async (selecionados: PreviaCotacao[]): Promise<ResultadoAprovacao> => {
    if (!podeAprovarCot) { toast({ title: "Você não possui permissão para aprovar cotações.", variant: "destructive" }); return { status: "bloqueado" }; }
    if (selecionados.length === 0 || !usuarioLogado?.id) return { status: "bloqueado" };
    if (!podeAprovar(total(selecionados), "compras")) return { status: "bloqueado" };

    setOtpStep("verifying");
    setOtpError("");
    try {
      const { data, error } = await supabase.functions.invoke("mfa-verify-otp", {
        body: { usuario_id: usuarioLogado.id, purpose: PROPOSITO_CODIGO, code: otpCode },
      });
      if (error || !data?.success) {
        setOtpStep("await");
        setOtpError(data?.error || error?.message || "Código inválido.");
        return { status: "codigo" };
      }
    } catch (e: unknown) {
      setOtpStep("await");
      setOtpError(e instanceof Error ? e.message : "Falha ao validar código.");
      return { status: "codigo" };
    }

    setProcessing(true);
    let aprovadas = 0;
    let pedidosEmitidos = 0;
    for (const prev of selecionados) {
      try {
        const cot = prev.cotacao;
        const req = requisicoes.find(r => r.id === cot.requisicaoId);
        if (!req) continue;

        const itensVencedores: ItemVencedor[] = prev.itens.filter(i => i.fornecedorId).map(i => ({
          itemId: i.itemId, fornecedorId: i.fornecedorId, fornecedorNome: i.fornecedorNome,
        }));
        const fornIds = [...new Set(itensVencedores.map(iv => iv.fornecedorId))];
        const principal = fornIds[0];
        if (!principal) continue;

        await aprovarCotacao(cot.id, principal, justificativa, itensVencedores);

        const pedidos: PedidoCompra[] = [];
        for (const fid of fornIds) {
          const prop = cot.propostas.find(p => p.fornecedorId === fid);
          if (!prop) continue;
          const itemIds = itensVencedores.filter(iv => iv.fornecedorId === fid).map(iv => iv.itemId);
          const itensPedido = prop.itens
            .filter(i => itemIds.includes(i.itemId))
            .map(i => ({ itemId: i.itemId, descricao: i.descricao, quantidade: i.quantidade, unidadeMedida: i.unidadeMedida, precoUnitario: i.precoUnitario, valorTotal: i.precoUnitario * i.quantidade }));
          const novo = await addPedido({
            cotacaoId: cot.id,
            requisicaoId: cot.requisicaoId,
            requisicaoNumero: cot.requisicaoNumero,
            comprador: usuarioLogado?.nome || "Comprador",
            fornecedorId: prop.fornecedorId,
            fornecedorNome: prop.fornecedorNome,
            itens: itensPedido,
            condicaoPagamento: prop.condicaoPagamento,
            prazoEntrega: prop.prazoEntrega,
            localEntrega: req.localEntrega || "",
            observacoes: "",
          } as any);
          if (!novo) continue;
          pedidos.push(novo);
          pedidosEmitidos++;
        }
        // Com a ordem emitida, cotação e requisição mudam de status antes da assinatura e dos avisos.
        if (pedidos.length > 0) {
          await updateStatus(cot.requisicaoId, "Pedido Emitido", usuarioLogado?.nome || "Aprovador",
            fornIds.length > 1 ? `${fornIds.length} pedidos gerados (${origem})` : `Pedido gerado (${origem})`);
          await concluirRevisaoConfirmacao(cot.id, { requisicaoJaAtualizada: true });
        }
        await Promise.all(pedidos.map(p => assinarPedido(p)));
        await Promise.all(pedidos.map(p => notificarPedidoNoGrupo(p, cot.requisicaoId)));
        notificarCliente(cot.requisicaoId);
        aprovadas++;
      } catch (e) {
        console.error("Erro ao aprovar cotação:", e);
      }
    }
    setProcessing(false);
    setOtpStep("idle");
    setOtpCode("");
    return { status: "feito", aprovadas, pedidos: pedidosEmitidos };
  };

  return { podeAprovarCot, processing, otpStep, otpCode, setOtpCode, otpTelefone, otpError, enviarOtp, iniciar, executar };
}
