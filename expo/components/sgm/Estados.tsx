import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

export function EsqueletoLista({ linhas = 5 }: { linhas?: number }) {
  return (
    <View className="gap-item" accessibilityLabel="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <View key={i} className="rounded-card bg-card p-inset">
          <View className="h-4 w-24 rounded-full bg-muted" />
          <View className="mt-stack h-4 w-3/4 rounded-full bg-muted" />
          <View className="mt-stack h-4 w-1/2 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  );
}

export function Falha({ mensagem, onTentar }: { mensagem: string; onTentar: () => void }) {
  return (
    <View className="items-start gap-item rounded-card bg-card p-inset" accessibilityRole="alert">
      <Text>{mensagem}</Text>
      <Button variant="tinted" onPress={onTentar}>
        Tentar novamente
      </Button>
    </View>
  );
}

export function Vazio({ texto, acao, onAcao }: { texto: string; acao?: string; onAcao?: () => void }) {
  return (
    <View className="items-start gap-item rounded-card bg-card p-inset">
      <Text className="text-muted-foreground">{texto}</Text>
      {acao && onAcao ? (
        <Button variant="tinted" onPress={onAcao}>
          {acao}
        </Button>
      ) : null}
    </View>
  );
}
