import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";

const ENDERECO_SGM = "https://reserva.lasant.com.br";

export default function Entrada() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[
        readable,
        { flexGrow: 1, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 20 },
      ]}
    >
      <View className="flex-1 justify-center px-margin">
        {/* A marca tem letras azul-marinho: a placa branca a mantém legível também no modo escuro. */}
        <View className="self-start rounded-card bg-white p-inset">
          <Image
            source={require("../assets/logo-lasant.png")}
            style={{ width: 196, height: 80 }}
            contentFit="contain"
            accessibilityLabel="Lasant Construções"
          />
        </View>
        <Text variant="title" className="mt-group">
          SGM Lasant
        </Text>
        <Text className="mt-stack text-muted-foreground">
          A entrada com seu usuário e senha do SGM está sendo preparada para o celular. Enquanto isso, o SGM
          completo abre no navegador.
        </Text>
      </View>
      <View className="px-margin">
        <Button className="min-h-[52px]" onPress={() => void WebBrowser.openBrowserAsync(ENDERECO_SGM)}>
          Abrir o SGM
        </Button>
      </View>
    </ScrollView>
  );
}
