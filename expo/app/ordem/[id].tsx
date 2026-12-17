import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Falha } from "@/components/sgm/Estados";
import { Selo } from "@/components/sgm/Selo";
import { Text } from "@/components/ui/Text";
import { obterOrdem } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { dataCurta, mensagemErro } from "@/lib/sgm";
import { useConsulta } from "@/lib/useConsulta";

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  if (!valor) return null;
  return (
    <View className="py-2">
      <Text variant="caption">{rotulo}</Text>
      <Text>{valor}</Text>
    </View>
  );
}

export default function OrdemDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const consulta = useConsulta(() => obterOrdem({ id }), `os-${id}`);
  const os = consulta.dados;

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: os ? `OS ${os.numero}` : "Ordem de Serviço", headerBackTitle: "Voltar" }} />
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { paddingTop: 16, paddingBottom: insets.bottom + 32, paddingHorizontal: 20 }]}
      >
        {consulta.carregando ? (
          <View className="gap-item rounded-card bg-card p-inset" accessibilityLabel="Carregando">
            <View className="h-5 w-1/2 rounded-full bg-muted" />
            <View className="h-4 w-3/4 rounded-full bg-muted" />
            <View className="h-4 w-full rounded-full bg-muted" />
          </View>
        ) : null}
        {consulta.erro && !os ? (
          <Falha mensagem={mensagemErro(consulta.erro, "Não foi possível abrir a ordem de serviço.")} onTentar={consulta.recarregar} />
        ) : null}
        {os ? (
          <>
            <View className="flex-row flex-wrap gap-stack">
              <Selo texto={os.situacao} />
              <Selo texto={os.prioridade} />
            </View>
            <Text variant="subtitle" className="mt-item">
              {os.cliente || "Cliente não informado"}
            </Text>
            {os.local ? <Text variant="caption">{os.local}</Text> : null}

            <View className="mt-inset rounded-card bg-card p-inset">
              <Campo rotulo="Descrição do serviço" valor={os.descricao || "Sem descrição"} />
              <Campo rotulo="Solicitação de origem" valor={os.solicitacao ? `SS ${os.solicitacao}` : ""} />
              <Campo rotulo="Categoria" valor={os.categoria} />
              <Campo rotulo="Serviço" valor={os.servico} />
              <Campo rotulo="Ressalva da aprovação" valor={os.ressalva} />
              <Campo rotulo="Solicitante" valor={os.solicitante} />
              <Campo rotulo="Aberta em" valor={dataCurta(os.criadaEm)} />
              <Campo rotulo="Início" valor={os.inicio} />
              <Campo rotulo="Término" valor={os.termino} />
              <Campo rotulo="Profissionais" valor={os.profissionais.join(", ")} />
              <Campo rotulo="Conclusão" valor={os.conclusao} />
            </View>

            {os.historico.length > 0 ? (
              <>
                <Text variant="subtitle" className="mt-group">
                  Histórico
                </Text>
                <View className="mt-item rounded-card bg-card px-inset py-2">
                  {os.historico.map((h, i) => (
                    <View key={`${h.data}-${i}`} className="py-2">
                      <Text className="font-semibold">{h.situacao}</Text>
                      <Text variant="caption">
                        {dataCurta(h.data)}
                        {h.usuario ? ` · ${h.usuario}` : ""}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}
