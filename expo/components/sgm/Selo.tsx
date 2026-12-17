import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

const tons: Record<string, string> = {
  "Aguardando aprovação": "bg-amber-100 dark:bg-amber-900/50",
  Emergencial: "bg-red-100 dark:bg-red-900/50",
  "A: IMEDIATA": "bg-red-100 dark:bg-red-900/50",
  Urgente: "bg-amber-100 dark:bg-amber-900/50",
  "B: URGENTE": "bg-amber-100 dark:bg-amber-900/50",
  Aprovada: "bg-emerald-100 dark:bg-emerald-900/50",
  Concluída: "bg-emerald-100 dark:bg-emerald-900/50",
  Faturada: "bg-emerald-100 dark:bg-emerald-900/50",
  Cancelada: "bg-red-100 dark:bg-red-900/50",
};

const textos: Record<string, string> = {
  "Aguardando aprovação": "text-amber-900 dark:text-amber-100",
  Emergencial: "text-red-900 dark:text-red-100",
  "A: IMEDIATA": "text-red-900 dark:text-red-100",
  Urgente: "text-amber-900 dark:text-amber-100",
  "B: URGENTE": "text-amber-900 dark:text-amber-100",
  Aprovada: "text-emerald-900 dark:text-emerald-100",
  Concluída: "text-emerald-900 dark:text-emerald-100",
  Faturada: "text-emerald-900 dark:text-emerald-100",
  Cancelada: "text-red-900 dark:text-red-100",
};

export function Selo({ texto }: { texto: string }) {
  if (!texto) return null;
  return (
    <View className={cn("self-start rounded-full px-3 py-1", tons[texto] ?? "bg-muted")}>
      <Text className={cn("text-xs font-semibold", textos[texto] ?? "text-foreground")}>{texto}</Text>
    </View>
  );
}
