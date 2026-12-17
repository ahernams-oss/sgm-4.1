import { Image } from "expo-image";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Falha } from "@/components/sgm/Estados";
import { Filtros } from "@/components/sgm/Filtros";
import { Selo } from "@/components/sgm/Selo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { aprovarSolicitacao, obterSolicitacao } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { dataCurta, mensagemErro } from "@/lib/sgm";
import { useConsulta } from "@/lib/useConsulta";

const PRIORIDADES = [
  { valor: "Normal", rotulo: "Normal" },
  { valor: "Urgente", rotulo: "Urgente" },
  { valor: "Emergencial", rotulo: "Emergencial" },
];
type Prioridade = "Normal" | "Urgente" | "Emergencial";

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  if (!valor) return null;
  return (
    <View className="py-2">
      <Text variant="caption">{rotulo}</Text>
      <Text>{valor}</Text>
    </View>
  );
}

export default function SolicitacaoDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const consulta = useConsulta(() => obterSolicitacao({ id }), `ss-${id}`);
  const ss = consulta.dados;

  const [prioridade, setPrioridade] = useState<Prioridade | "">("");
  const [ressalva, setRessalva] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const aprovar = async () => {
    if (!prioridade || salvando) return;
    setSalvando(true);
    setErro("");
    try {
      const r = await aprovarSolicitacao({ id, prioridade, ressalva: ressalva.trim() || undefined });
      success();
      toast.show({ message: `Solicitação aprovada · OS ${r.ordemNumero} aberta`, symbol: "checkmark.circle" });
      setAviso(
        r.avisoEmergencia === "falhou"
          ? "A solicitação foi aprovada, mas o aviso de emergência no WhatsApp não foi confirmado. Avise o grupo do cliente."
          : "",
      );
      setConfirmando(false);
      await consulta.recarregar();
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível aprovar agora. Confira sua conexão e tente novamente."));
      setConfirmando(false);
      // A situação pode ter mudado no SGM enquanto a tela estava aberta.
      void consulta.recarregar();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ headerShown: true, title: ss ? `SS ${ss.numero}` : "Solicitação", headerBackTitle: "Voltar" }} />
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingTop: 16, paddingBottom: insets.bottom + 32, paddingHorizontal: 20 }]}
      >
        {consulta.carregando ? (
          <View className="gap-item rounded-card bg-card p-inset" accessibilityLabel="Carregando">
            <View className="h-5 w-1/2 rounded-full bg-muted" />
            <View className="h-4 w-3/4 rounded-full bg-muted" />
            <View className="h-4 w-full rounded-full bg-muted" />
            <View className="h-4 w-2/3 rounded-full bg-muted" />
          </View>
        ) : null}
        {consulta.erro && !ss ? (
          <Falha mensagem={mensagemErro(consulta.erro, "Não foi possível abrir a solicitação.")} onTentar={consulta.recarregar} />
        ) : null}
        {ss ? (
          <>
            <View className="flex-row flex-wrap gap-stack">
              <Selo texto={ss.situacao} />
              <Selo texto={ss.prioridade} />
            </View>
            <Text variant="subtitle" className="mt-item">
              {ss.cliente || "Cliente não informado"}
            </Text>
            {ss.local ? <Text variant="caption">{ss.local}</Text> : null}

            <View className="mt-inset rounded-card bg-card p-inset">
              <Campo rotulo="Descrição do serviço" valor={ss.descricao || "Sem descrição"} />
              <Campo rotulo="Equipamento" valor={ss.equipamento} />
              <Campo rotulo="Observações" valor={ss.observacoes} />
              <Campo rotulo="Ressalva da aprovação" valor={ss.ressalva} />
              <Campo rotulo="Solicitante" valor={ss.solicitante} />
              <Campo rotulo="Aberta em" valor={dataCurta(ss.criadaEm)} />
            </View>

            {ss.imagens.length > 0 ? (
              <>
                <Text variant="subtitle" className="mt-group">
                  Fotos
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-item" contentContainerClassName="gap-item">
                  {ss.imagens.map((url, i) => (
                    <Image
                      key={url}
                      source={{ uri: url }}
                      style={{ width: 220, height: 165, borderRadius: 12 }}
                      contentFit="cover"
                      transition={150}
                      accessibilityLabel={`Foto ${i + 1} da solicitação`}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {aviso ? (
              <View className="mt-inset rounded-card bg-amber-100 p-inset dark:bg-amber-900/50" accessibilityRole="alert">
                <Text className="text-amber-900 dark:text-amber-100">{aviso}</Text>
              </View>
            ) : null}

            {ss.podeAprovar ? (
              <View className="mt-group rounded-card bg-card p-inset">
                <Text variant="subtitle">Aprovar solicitação</Text>
                <Text variant="caption" className="mt-inline">
                  Ao aprovar, a Ordem de Serviço é aberta automaticamente.
                </Text>
                <Text variant="caption" className="mt-item">
                  Prioridade
                </Text>
                <View className="mt-inline">
                  <Filtros
                    opcoes={PRIORIDADES}
                    valor={prioridade}
                    onMudar={(v) => {
                      setPrioridade(v as Prioridade);
                      setConfirmando(false);
                    }}
                  />
                </View>
                <Text variant="caption" className="mt-item">
                  Ressalva (opcional)
                </Text>
                <Input
                  value={ressalva}
                  onChangeText={setRessalva}
                  placeholder="Alguma condição para a execução?"
                  accessibilityLabel="Ressalva da aprovação"
                  multiline
                  maxLength={2000}
                  className="mt-inline min-h-[88px]"
                  textAlignVertical="top"
                />
                {erro ? (
                  <Text className="mt-item text-destructive" accessibilityRole="alert">
                    {erro}
                  </Text>
                ) : null}
                {confirmando ? (
                  <View className="mt-inset gap-stack">
                    <Text className="font-semibold">Confirma a aprovação como {prioridade}? Não é possível desfazer pelo aplicativo.</Text>
                    <Button disabled={salvando} onPress={() => void aprovar()}>
                      {salvando ? "Aprovando..." : "Confirmar aprovação"}
                    </Button>
                    <Button variant="ghost" disabled={salvando} onPress={() => setConfirmando(false)}>
                      Cancelar
                    </Button>
                  </View>
                ) : (
                  <Button
                    className="mt-inset min-h-[52px]"
                    onPress={() => {
                      if (!prioridade) {
                        setErro("Selecione o nível de prioridade.");
                        return;
                      }
                      setErro("");
                      setConfirmando(true);
                    }}
                  >
                    Aprovar e abrir O.S.
                  </Button>
                )}
              </View>
            ) : ss.situacao === "Aguardando aprovação" && ss.motivoSemAprovacao ? (
              <View className="mt-group rounded-card bg-card p-inset">
                <Text className="text-muted-foreground">{ss.motivoSemAprovacao}</Text>
              </View>
            ) : null}

            {ss.historico.length > 0 ? (
              <>
                <Text variant="subtitle" className="mt-group">
                  Histórico
                </Text>
                <View className="mt-item rounded-card bg-card px-inset py-2">
                  {ss.historico.map((h, i) => (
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
    </KeyboardAvoidingView>
  );
}
