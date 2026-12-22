import type { ReactNode } from "react";
import type { Requisicao } from "@/contexts/RequisicaoContext";
import { Badge } from "@/components/ui/badge";
import { exibirData } from "@/lib/exibirData";

const v = (x?: string | string[] | null) => {
  const t = Array.isArray(x) ? x.filter(Boolean).join(", ") : (x ?? "").toString().trim();
  return t || "—";
};

function Campo({ label, valor, largo }: { label: string; valor?: string | string[]; largo?: boolean }) {
  return (
    <div className={largo ? "sm:col-span-2" : ""}>
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="whitespace-pre-wrap break-words text-sm">{v(valor)}</div>
    </div>
  );
}

function Secao({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-dashed pt-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{numero}</span>
        {titulo}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Visualização em formato de ticket, na sequência lógica do formulário da requisição. */
export default function RequisicaoTicket({ req }: { req: Requisicao }) {
  const origem = (req.origemVaga || "").toLowerCase();
  const substituicao = origem.includes("substitu");
  const promocao = origem.includes("promo");
  let n = 0;
  return (
    <div className="flex-1 overflow-y-auto rounded-lg border bg-card p-5 space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Requisição de Pessoal</div>
          <div className="text-2xl font-bold">RP #{req.numero}</div>
          <div className="truncate text-sm text-muted-foreground">{v(req.unidade)}</div>
        </div>
        <div className="text-right space-y-1">
          <Badge>{req.status}</Badge>
          <div className="text-xs text-muted-foreground">Aberta em {v(req.dataCriacao)}</div>
        </div>
      </div>

      <Secao numero={++n} titulo="Identificação">
        <Campo label="Solicitante" valor={req.solicitante} />
        <Campo label="Unidade" valor={req.unidade} />
        <Campo label="Headcount" valor={req.headcount} />
        <Campo label="Orçamento" valor={req.orcamento} />
      </Secao>

      <Secao numero={++n} titulo="Vaga">
        <Campo label="Cargo" valor={req.cargoNome} />
        <Campo label="Tipo de vaga" valor={req.tipoVaga} />
        <Campo label="Jornada" valor={req.jornada} />
        <Campo label="Carga horária" valor={req.cargaHoraria} />
        <Campo label="Tipo de contratação" valor={req.tipoContratacao} />
        {req.tipoContratacaoDetalhe ? <Campo label="Detalhe da contratação" valor={req.tipoContratacaoDetalhe} /> : null}
        <Campo label="Recrutamento" valor={req.internoExterno} />
        <Campo label="Salário da vaga" valor={req.salarioVaga} />
      </Secao>

      <Secao numero={++n} titulo="Origem da vaga">
        <Campo label="Origem" valor={req.origemVaga} />
        {req.motivoOutros ? <Campo label="Motivo" valor={req.motivoOutros} /> : null}
        {promocao ? <Campo label="Funcionário a promover" valor={req.funcionarioPromocao} /> : null}
        {substituicao ? (
          <>
            <Campo label="Substituído" valor={req.nomeSubstituido} />
            <Campo label="Matrícula" valor={req.matricula} />
            <Campo label="Cargo do substituído" valor={req.cargoSubstituido} />
            <Campo label="Salário do substituído" valor={req.salarioSubstituido} />
            <Campo label="Data de desligamento" valor={exibirData(req.dataDesligamento, "")} />
          </>
        ) : null}
      </Secao>

      <Secao numero={++n} titulo="Perfil do candidato">
        <Campo label="Formação" valor={req.formacao} />
        <Campo label="Detalhe da formação" valor={req.formacaoDetalhe} />
        <Campo label="Experiência" valor={req.experiencia} largo />
        <Campo label="Conhecimentos de informática" valor={req.conhecimentoInformatica} largo />
        <Campo label="Atividades do cargo" valor={req.atividadesCargo} largo />
      </Secao>

      {req.indicados?.length ? (
        <Secao numero={++n} titulo="Indicados">
          {req.indicados.map((i, k) => (
            <div key={k} className="rounded border p-2 text-sm sm:col-span-2">
              <div className="font-medium">{v(i.nome)}</div>
              <div className="text-xs text-muted-foreground">CPF {v(i.cpf)} · {v(i.telefone)} · {v(i.email)}</div>
            </div>
          ))}
        </Secao>
      ) : null}

      <Secao numero={++n} titulo="Andamento">
        <Campo label="Aprovado por" valor={req.aprovadoPor} />
        <div className="sm:col-span-2 space-y-2">
          {req.historicoStatus?.length ? req.historicoStatus.map((h, k) => (
            <div key={k} className="border-l-2 border-primary pl-3 text-sm">
              <div className="font-medium">{h.status} <span className="font-normal text-muted-foreground">· {v(h.dataHora)}{h.usuario ? ` · ${h.usuario}` : ""}</span></div>
              {h.observacao ? <div className="text-muted-foreground whitespace-pre-wrap">{h.observacao}</div> : null}
            </div>
          )) : <div className="text-sm text-muted-foreground">Sem movimentações.</div>}
        </div>
      </Secao>
    </div>
  );
}
