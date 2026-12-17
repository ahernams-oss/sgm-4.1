import * as WebBrowser from "expo-web-browser";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Falha } from "@/components/sgm/Estados";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { obterPerfilSgm } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { mensagemErro, moeda } from "@/lib/sgm";
import { signOut } from "@/lib/supabase-auth";
import { useConsulta } from "@/lib/useConsulta";

const ENDERECO_SGM = "https://reserva.lasant.com.br";

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View className="flex-row items-start justify-between gap-item py-2">
      <Text className="text-muted-foreground">{rotulo}</Text>
      <Text className="flex-1 text-right font-semibold">{valor}</Text>
    </View>
  );
}

export default function Conta() {
  const insets = useSafeAreaInsets();
  const barra = useTabBarClearance();
  const perfil = useConsulta(() => obterPerfilSgm(), "perfil");
  const p = perfil.dados;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        readable,
        {
          paddingTop: Platform.OS === "ios" ? 12 : insets.top + 12,
          paddingBottom: Platform.OS === "web" ? barra + 16 : 24,
          paddingHorizontal: 20,
        },
      ]}
    >
      <Text variant="title">Conta</Text>
      <View className="mt-inset rounded-card bg-card p-inset">
        {perfil.carregando ? (
          <View className="gap-item" accessibilityLabel="Carregando">
            <View className="h-4 w-2/3 rounded-full bg-muted" />
            <View className="h-4 w-1/2 rounded-full bg-muted" />
            <View className="h-4 w-3/4 rounded-full bg-muted" />
          </View>
        ) : p ? (
          <>
            <Text variant="subtitle">{p.nome || "Usuário do SGM"}</Text>
            <Text variant="caption">{p.email}</Text>
            <View className="mt-item">
              <Linha rotulo="Solicitações de Serviço" valor={p.verSolicitacoes ? "Liberado" : "Sem acesso"} />
              <Linha rotulo="Ordens de Serviço" valor={p.verOrdens ? "Liberado" : "Sem acesso"} />
              <Linha rotulo="Aprovar solicitações" valor={p.aprovarSolicitacoes ? "Liberado" : "Sem permissão"} />
              <Linha
                rotulo="Limite de aprovação"
                valor={p.limiteAprovacaoOs > 0 ? moeda(p.limiteAprovacaoOs) : "Sem limite cadastrado"}
              />
            </View>
          </>
        ) : null}
      </View>
      {perfil.erro && !p ? (
        <View className="mt-item">
          <Falha mensagem={mensagemErro(perfil.erro, "Não foi possível carregar seus dados.")} onTentar={perfil.recarregar} />
        </View>
      ) : null}
      <Text variant="caption" className="mt-item">
        As permissões são as mesmas do seu perfil no SGM. Para alterá-las, procure o administrador do sistema.
      </Text>
      <View className="mt-group gap-item">
        <Button variant="tinted" onPress={() => void WebBrowser.openBrowserAsync(ENDERECO_SGM)}>
          Abrir o SGM completo
        </Button>
        <Button variant="ghost" onPress={() => void signOut()}>
          Sair
        </Button>
      </View>
    </ScrollView>
  );
}
