import { useEffect, useState } from "react";

import { CartaoRegistro } from "@/components/sgm/CartaoRegistro";
import { TelaLista } from "@/components/sgm/TelaLista";
import { listarOrdens, type ListarOrdensOutput } from "@/lib/api.gen";
import { mensagemErro } from "@/lib/sgm";
import { useConsulta } from "@/lib/useConsulta";

type Ordem = ListarOrdensOutput["ordens"][number];

const FILTROS = [
  { valor: "", rotulo: "Todas" },
  { valor: "Aberta", rotulo: "Abertas" },
  { valor: "Serviço Confirmado", rotulo: "Confirmadas" },
  { valor: "Executada", rotulo: "Executadas" },
  { valor: "Validada", rotulo: "Validadas" },
  { valor: "Faturada", rotulo: "Faturadas" },
];

export default function Ordens() {
  const [situacao, setSituacao] = useState("Aberta");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");

  useEffect(() => {
    const espera = setTimeout(() => setBuscaAplicada(busca.trim()), 400);
    return () => clearTimeout(espera);
  }, [busca]);

  const consulta = useConsulta(
    () => listarOrdens({ situacao: situacao || undefined, busca: buscaAplicada || undefined }),
    `${situacao}|${buscaAplicada}`,
  );

  return (
    <TelaLista<Ordem>
      titulo="Ordens de Serviço"
      subtitulo="Acompanhe o andamento de cada O.S."
      itens={consulta.dados?.ordens}
      carregando={consulta.carregando}
      atualizando={consulta.atualizando}
      falha={consulta.erro ? mensagemErro(consulta.erro, "Não foi possível carregar as ordens de serviço.") : null}
      onRecarregar={consulta.recarregar}
      idDe={(o) => o.id}
      vazio={
        situacao || buscaAplicada
          ? "Nenhuma ordem de serviço encontrada com esse filtro."
          : "As ordens de serviço dos seus clientes aparecem aqui."
      }
      busca={{ valor: busca, onMudar: setBusca, dica: "Buscar por número, cliente ou descrição" }}
      filtros={{ opcoes: FILTROS, valor: situacao, onMudar: setSituacao }}
      renderItem={(o) => (
        <CartaoRegistro
          href={{ pathname: "/ordem/[id]", params: { id: o.id } }}
          titulo={o.solicitacao ? `OS ${o.numero} · SS ${o.solicitacao}` : `OS ${o.numero}`}
          cliente={o.cliente}
          local={o.local}
          descricao={o.descricao}
          situacao={o.situacao}
          prioridade={o.prioridade}
          criadaEm={o.criadaEm}
        />
      )}
    />
  );
}
