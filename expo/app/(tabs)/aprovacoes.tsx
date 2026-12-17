import { CartaoRegistro } from "@/components/sgm/CartaoRegistro";
import { TelaLista } from "@/components/sgm/TelaLista";
import { listarSolicitacoes, type ListarSolicitacoesOutput } from "@/lib/api.gen";
import { mensagemErro } from "@/lib/sgm";
import { useConsulta } from "@/lib/useConsulta";

type Solicitacao = ListarSolicitacoesOutput["solicitacoes"][number];

export default function Aprovacoes() {
  const consulta = useConsulta(() => listarSolicitacoes({ situacao: "Aguardando aprovação" }), "aguardando");
  const total = consulta.dados?.solicitacoes.length;

  return (
    <TelaLista<Solicitacao>
      titulo="Aprovações"
      subtitulo={
        total === undefined
          ? "Solicitações que aguardam decisão"
          : total === 1
            ? "1 solicitação aguarda decisão"
            : `${total} solicitações aguardam decisão`
      }
      itens={consulta.dados?.solicitacoes}
      carregando={consulta.carregando}
      atualizando={consulta.atualizando}
      falha={consulta.erro ? mensagemErro(consulta.erro, "Não foi possível carregar as aprovações.") : null}
      onRecarregar={consulta.recarregar}
      idDe={(s) => s.id}
      vazio="Nenhuma solicitação aguardando aprovação. As novas aparecem aqui assim que forem abertas."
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
