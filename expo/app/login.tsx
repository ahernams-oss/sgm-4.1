import { Image } from "expo-image";
import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { entrarSgm } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { mensagemErro } from "@/lib/sgm";
import { useSession } from "@/lib/supabase-auth";

export default function Login() {
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState("");
  const campoSenha = useRef<TextInputInstance>(null);

  if (!loading && session) return <Redirect href="/" />;

  const entrar = async () => {
    if (entrando) return;
    if (!email.trim() || !senha) {
      setErro("Informe seu e-mail e sua senha do SGM.");
      return;
    }
    setErro("");
    setEntrando(true);
    try {
      // O SGM confere a senha e devolve a chave que abre a sessão neste aparelho.
      const acesso = await entrarSgm({ email: email.trim().toLowerCase(), senha: senha.trim() });
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: acesso.tokenHash });
      if (error) setErro("Não foi possível abrir sua sessão agora. Tente novamente.");
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível entrar agora. Confira sua conexão e tente novamente."));
    } finally {
      setEntrando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          readable,
          { flexGrow: 1, justifyContent: "center", paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, paddingHorizontal: 20 },
        ]}
      >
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
        <Text className="mt-inline text-muted-foreground">Entre com o mesmo e-mail e senha que você usa no SGM.</Text>

        <View className="mt-group gap-item">
          <View className="gap-inline">
            <Text variant="caption">E-mail</Text>
            <Input
              value={email}
              onChangeText={setEmail}
              placeholder="seu.email@lasant.com.br"
              accessibilityLabel="E-mail"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => campoSenha.current?.focus()}
              className="bg-card"
            />
          </View>
          <View className="gap-inline">
            <Text variant="caption">Senha</Text>
            <Input
              ref={campoSenha}
              value={senha}
              onChangeText={setSenha}
              placeholder="Sua senha do SGM"
              accessibilityLabel="Senha"
              secureTextEntry
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={() => void entrar()}
              className="bg-card"
            />
          </View>
          {erro ? (
            <Text className="text-destructive" accessibilityRole="alert">
              {erro}
            </Text>
          ) : null}
          <Button className="mt-stack min-h-[52px]" disabled={entrando} onPress={() => void entrar()}>
            {entrando ? "Entrando..." : "Entrar"}
          </Button>
        </View>
        <Text variant="caption" className="mt-group">
          Esqueceu a senha? Redefina pelo SGM no navegador ou procure o administrador do sistema.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
