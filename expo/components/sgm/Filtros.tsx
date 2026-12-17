import { Pressable, ScrollView } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

export type OpcaoFiltro = { valor: string; rotulo: string };

export function Filtros({ opcoes, valor, onMudar }: { opcoes: OpcaoFiltro[]; valor: string; onMudar: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-stack">
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
            onPress={() => onMudar(o.valor)}
            className={cn(
              "min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4",
              ativo ? "bg-primary" : "bg-card active:bg-secondary",
            )}
          >
            <Text className={cn("text-sm font-semibold", ativo ? "text-primary-foreground" : "text-foreground")}>
              {o.rotulo}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
