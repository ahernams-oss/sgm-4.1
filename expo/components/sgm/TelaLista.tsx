import type { ReactElement } from "react";
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";

import { EsqueletoLista, Falha, Vazio } from "./Estados";
import { Filtros, type OpcaoFiltro } from "./Filtros";

type Props<T> = {
  titulo: string;
  subtitulo?: string;
  itens: T[] | undefined;
  carregando: boolean;
  atualizando: boolean;
  falha: string | null;
  onRecarregar: () => void;
  renderItem: (item: T) => ReactElement;
  idDe: (item: T) => string;
  vazio: string;
  busca?: { valor: string; onMudar: (v: string) => void; dica: string };
  filtros?: { opcoes: OpcaoFiltro[]; valor: string; onMudar: (v: string) => void };
};

/** Lista de uma aba: a FlatList é dona da rolagem; título, busca, filtros e estados ficam no cabeçalho. */
export function TelaLista<T>(p: Props<T>) {
  const insets = useSafeAreaInsets();
  const barra = useTabBarClearance();
  // No iPhone a barra nativa já reserva o topo e a base; no Android e na web só a base.
  const topo = Platform.OS === "ios" ? 12 : insets.top + 12;
  const base = Platform.OS === "web" ? barra + 16 : 24;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        data={p.falha && !p.itens ? [] : (p.itens ?? [])}
        keyExtractor={p.idDe}
        renderItem={({ item }) => p.renderItem(item)}
        ItemSeparatorComponent={Separador}
        refreshControl={<RefreshControl refreshing={p.atualizando} onRefresh={p.onRecarregar} />}
        contentContainerStyle={[readable, { paddingTop: topo, paddingBottom: base, paddingHorizontal: 20 }]}
        ListHeaderComponent={
          <View className="mb-inset gap-item">
            <View>
              <Text variant="title">{p.titulo}</Text>
              {p.subtitulo ? <Text variant="caption">{p.subtitulo}</Text> : null}
            </View>
            {p.busca ? (
              <Input
                value={p.busca.valor}
                onChangeText={p.busca.onMudar}
                placeholder={p.busca.dica}
                accessibilityLabel={p.busca.dica}
                returnKeyType="search"
                autoCorrect={false}
                className="bg-card"
              />
            ) : null}
            {p.filtros ? <Filtros {...p.filtros} /> : null}
            {p.falha ? <Falha mensagem={p.falha} onTentar={p.onRecarregar} /> : null}
          </View>
        }
        ListEmptyComponent={
          p.carregando ? <EsqueletoLista /> : p.falha ? undefined : <Vazio texto={p.vazio} />
        }
      />
    </KeyboardAvoidingView>
  );
}

function Separador() {
  return <View className="h-3" />;
}
