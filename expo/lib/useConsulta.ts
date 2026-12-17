import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

type Estado<T> = { dados: T | undefined; erro: unknown; carregando: boolean; atualizando: boolean };

/** Lê dados do SGM, relê quando a tela volta ao foco e mantém o conteúdo anterior enquanto atualiza. */
export function useConsulta<T>(buscar: () => Promise<T>, chave: string) {
  const [estado, setEstado] = useState<Estado<T>>({ dados: undefined, erro: null, carregando: true, atualizando: false });
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;
  const pedido = useRef(0);
  const chaveAtual = useRef(chave);

  const carregar = useCallback(async (manual = false) => {
    const meu = ++pedido.current;
    setEstado((e) => ({ ...e, erro: null, carregando: e.dados === undefined, atualizando: manual }));
    try {
      const dados = await buscarRef.current();
      if (meu === pedido.current) setEstado({ dados, erro: null, carregando: false, atualizando: false });
    } catch (erro) {
      if (meu === pedido.current) setEstado((e) => ({ ...e, erro, carregando: false, atualizando: false }));
    }
  }, []);

  useEffect(() => {
    if (chaveAtual.current === chave) return;
    chaveAtual.current = chave;
    setEstado({ dados: undefined, erro: null, carregando: true, atualizando: false });
    void carregar();
  }, [chave, carregar]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  return { ...estado, recarregar: () => carregar(true) };
}
