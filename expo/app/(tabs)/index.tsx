import { useEffect, useState } from "react";

import { CartaoRegistro } from "@/components/sgm/CartaoRegistro";
import { TelaLista } from "@/components/sgm/TelaLista";
import { listarSolicitacoes, type ListarSolicitacoesOutput } from "@/lib/api.gen";
import { mensagemErro } from "@/lib/sgm";
import { useConsulta } from "@/lib/useConsulta";

type Solicitacao = ListarSolicitacoesOutput["solicitacoes"][number];

const FILTROS = [
  { valor: "", rotulo: "Todas" },
  { valor: "Aguardando aprovação", rotulo: "Aguardando" },
  { valor: "Orçamento Disponível", rotulo: "Com orçamento" },
  { valor: "Aprovada", rotulo: "Aprovadas" },
  { valor: "Concluída", rotulo: "Concluídas" },
];

export default function Solicitacoes() {
  const [situacao, setSituacao] = useState("");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");

  // Espera a pessoa parar de digitar antes de consultar o SGM.
  useEffect(() => {
    const espera = setTimeout(() => setBuscaAplicada(busca.trim()), 400);
    return () => clearTimeout(espera);
  }, [busca]);

  const consulta = useConsulta(
    () => listarSolicitacoes({ situacao: situacao || undefined, busca: buscaAplicada || undefined }),
    `${situacao}|${buscaAplicada}`,
  );

  return (
    <TelaLista<Solicitacao>
      titulo="Solicitações"
      subtitulo="Solicitações de Serviço dos seus clientes"
      itens={consulta.dados?.solicitacoes}
      carregando={consulta.carregando}
      atualizando={consulta.atualizando}
      falha={consulta.erro ? mensagemErro(consulta.erro, "Não foi possível carregar as solicitações.") : null}
      onRecarregar={consulta.recarregar}
      idDe={(s) => s.id}
      vazio={
        situacao || buscaAplicada
          ? "Nenhuma solicitação encontrada com esse filtro."
          : "As solicitações de serviço dos seus clientes aparecem aqui."
      }
      busca={{ valor: busca, onMudar: setBusca, dica: "Buscar por número, cliente ou descrição" }}
      filtros={{ opcoes: FILTROS, valor: situacao, onMudar: setSituacao }}
      renderItem={(s) => (
        <CartaoRegistro
          href={{ pathname: "/solicitacao/[id]", params: { id: s.id } }}
          titulo={`SS ${s.numero}`}
          cliente={s.cliente}
          local={s.local}
          descricao={s.descricao}
          situacao={s.situacao}
          prioridade={s.prioridade}
          criadaEm={s.criadaEm}
        />
      )}
    />
  );
}
