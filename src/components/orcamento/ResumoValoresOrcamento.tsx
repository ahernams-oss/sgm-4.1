import { SiglaBdi } from "@/components/os/SiglaBdi";
import { formatarPercentualBdi, type ParcelaResumoOrcamento, type ResumoBdiOrcamento } from "@/lib/bdiOrcamento";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Campo({ rotulo, valor, destaque }: { rotulo: React.ReactNode; valor: string; destaque?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className={`font-bold ${destaque ? "text-primary" : ""}`}>{valor}</p>
    </div>
  );
}

function Parcela({ parcela, sufixo = "" }: { parcela: ParcelaResumoOrcamento; sufixo?: string }) {
  return (
    <>
      <Campo rotulo={<><SiglaBdi percentual={parcela.percentual} />{sufixo}</>} valor={formatarPercentualBdi(parcela.percentual)} />
      <Campo rotulo={<>Valor <SiglaBdi percentual={parcela.percentual} />{sufixo}</>} valor={brl(parcela.valor)} />
    </>
  );
}

/** Quadro de valores do orçamento, no mesmo formato do quadro da O.S.: itens, desconto/BDI e o valor final em destaque. */
export function ResumoValoresOrcamento({ valorItens, resumo }: { valorItens: number; resumo: ResumoBdiOrcamento | undefined }) {
  const rotuloFinal = resumo?.desconto
    ? <>VALOR TOTAL DO ORÇAMENTO (Itens + <SiglaBdi percentual={resumo.desconto.percentual} /> + {resumo.rotuloBdi} {formatarPercentualBdi(resumo.percentual)})</>
    : resumo ? `VALOR TOTAL COM BDI (${formatarPercentualBdi(resumo.percentual)})` : "VALOR TOTAL DO ORÇAMENTO";
  return (
    <div className="w-full rounded-lg border bg-muted/50 p-4" data-testid="resumo-valores-orcamento">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {resumo && <Campo rotulo="Valor dos Itens" valor={brl(valorItens)} />}
        {resumo?.desconto && (
          <>
            <Parcela parcela={resumo.desconto} />
            {resumo.eventuais && <Parcela parcela={resumo.eventuais} sufixo=" Serviços Eventuais" />}
            <Campo rotulo={<>Total com <SiglaBdi percentual={resumo.desconto.percentual} /></>} valor={brl(resumo.base)} />
          </>
        )}
        {resumo && (
          <>
            <Campo rotulo={resumo.desconto ? resumo.rotuloBdi : `${resumo.rotuloBdi} do contrato`} valor={formatarPercentualBdi(resumo.percentual)} />
            <Campo rotulo={`Valor ${resumo.rotuloBdi}`} valor={brl(resumo.valorBdi)} />
          </>
        )}
        <div className={`col-span-full flex flex-wrap items-baseline justify-between gap-2 ${resumo ? "border-t pt-3" : ""}`}>
          <p className="text-xs font-semibold text-muted-foreground">{rotuloFinal}</p>
          <p className="text-lg font-bold text-primary">{brl(resumo?.totalComBdi ?? valorItens)}</p>
        </div>
      </div>
    </div>
  );
}
