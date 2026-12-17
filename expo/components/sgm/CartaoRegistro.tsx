import { Link, type Href } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { dataCurta } from "@/lib/sgm";

import { Selo } from "./Selo";

type Props = {
  href: Href;
  titulo: string;
  cliente: string;
  local: string;
  descricao: string;
  situacao: string;
  prioridade: string;
  criadaEm: string;
};

export function CartaoRegistro({ href, titulo, cliente, local, descricao, situacao, prioridade, criadaEm }: Props) {
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo}, ${cliente}, ${situacao}`}
        className="min-h-[44px] rounded-card bg-card p-inset active:bg-secondary"
      >
        <View className="flex-row items-center justify-between gap-stack">
          <Text className="flex-1 font-semibold">{titulo}</Text>
          <Text variant="caption">{dataCurta(criadaEm)}</Text>
        </View>
        <Text className="mt-inline font-semibold" numberOfLines={1}>
          {cliente || "Cliente não informado"}
        </Text>
        {local ? (
          <Text variant="caption" numberOfLines={1}>
            {local}
          </Text>
        ) : null}
        <Text className="mt-stack text-muted-foreground" numberOfLines={2}>
          {descricao || "Sem descrição"}
        </Text>
        <View className="mt-item flex-row flex-wrap gap-stack">
          <Selo texto={situacao} />
          <Selo texto={prioridade} />
        </View>
      </Pressable>
    </Link>
  );
}
