import { useMemo, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { Ruler } from "lucide-react";
import BuscaSelect from "@/components/BuscaSelect";
import MaoObraMedicoes from "@/components/contratos/MaoObraMedicoes";
import { useClientes } from "@/contexts/ClientesContext";

export default function MaoObraMedicoesPage() {
  const { clientes } = useClientes();
  const [clienteId, setClienteId] = useState("");
  const [contratoId, setContratoId] = useState("");
  const carregando = useIsFetching({ queryKey: ["clientes"] }) > 0;

  const opcoesClientes = useMemo(() => clientes
    .filter(c => c.tipo === "Cliente" && (c.contratos || []).length > 0)
    .sort((a, b) => (a.codigo ?? Number.MAX_SAFE_INTEGER) - (b.codigo ?? Number.MAX_SAFE_INTEGER) || a.nome.localeCompare(b.nome, "pt-BR"))
    .map(c => ({
      id: c.id,
      descricao: `${c.codigo ? `${c.codigo} — ` : ""}${c.nome}`,
      textoBusca: `${c.codigo ?? ""} ${c.nome} ${c.nomeFantasia} ${c.cnpj}`,
    })), [clientes]);

  const cliente = clientes.find(c => c.id === clienteId && c.tipo === "Cliente");
  const contratos = cliente?.contratos || [];
  const contrato = contratos.find(c => c.id === contratoId);
  const opcoesContratos = contratos.map(c => ({
    id: c.id,
    descricao: `${c.numero} — ${c.descricao || "Sem descrição"}`,
    textoBusca: `${c.numero} ${c.numeroProcesso ?? ""} ${c.descricao} ${c.dataInicio} ${c.dataFim}`,
  }));

  return (
    <div className="container mx-auto max-w-full px-4 py-6">
      <div className="mb-6">
        <div className="mb-1 flex items-center gap-2 text-primary">
          <Ruler className="h-4 w-4" />
          <span className="text-xs font-medium uppercase tracking-wider">Ordens de Serviço</span>
        </div>
        <h1 className="text-2xl font-bold text-foreground">Mão de Obra e Medições</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Selecione um contrato para configurar postos, apontar horas, aprovar medições e gerar fechamentos.
          Este acesso não abre o cadastro de clientes.
        </p>
      </div>

      <section className="rounded-lg border border-border bg-card p-4" aria-label="Seleção do contrato">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Cliente</span>
            <BuscaSelect
              label="Cliente"
              value={clienteId}
              options={opcoesClientes}
              placeholder="Selecione o cliente"
              placeholderBusca="Buscar por código, nome ou CNPJ..."
              onValueChange={id => { setClienteId(id); setContratoId(""); }}
            />
          </div>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Contrato</span>
            <BuscaSelect
              label="Contrato"
              value={contratoId}
              options={opcoesContratos}
              disabled={!cliente}
              placeholder={cliente ? "Selecione o contrato" : "Selecione primeiro o cliente"}
              placeholderBusca="Buscar por número, processo ou descrição..."
              onValueChange={setContratoId}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          São exibidos somente clientes e contratos liberados para o seu usuário.
        </p>
      </section>

      {carregando && <p className="py-6 text-sm text-muted-foreground">Carregando clientes e contratos…</p>}
      {!carregando && opcoesClientes.length === 0 && (
        <p className="py-6 text-sm text-muted-foreground">Nenhum cliente com contrato foi encontrado entre os seus acessos.</p>
      )}
      {cliente && contrato && (
        <MaoObraMedicoes
          key={`${cliente.id}:${contrato.id}`}
          cliente={cliente}
          contrato={contrato}
          prefixoPermissao="os_mao_obra"
        />
      )}
    </div>
  );
}
