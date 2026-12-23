import { useAuth } from "@/contexts/AuthContext";
import { usePerfisAcesso } from "@/contexts/PerfisAcessoContext";
import { useCargos } from "@/contexts/CargosContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cargoEditaRpQualquerStatus, cargoEhDiretorGeral, cargoTemAcessoTotal, permissoesComTimeCompras, temPermissao, temPermissaoNoModulo } from "@/lib/permissoes";

export function usePermissao() {
  const { usuarioLogado } = useAuth();
  const { perfis } = usePerfisAcesso();
  const { cargos } = useCargos();

  const cargo = cargos.find(c => c.id === usuarioLogado?.cargoId);
  const acessoTotal = cargo ? cargoTemAcessoTotal(cargo.nome) : false;
  const isDiretor = cargoEhDiretorGeral(cargo?.nome);
  const editaRpQualquerStatus = cargoEditaRpQualquerStatus(cargo?.nome);

  const perfil = perfis.find(p => p.id === usuarioLogado?.perfilAcessoId);

  // A marcação "Time compras" é lida do cadastro, não da sessão, para valer sem novo login.
  const usuarioId = usuarioLogado?.id ?? "";
  const { data: timeCompras = false } = useQuery({
    enabled: usuarioId !== "",
    queryKey: ["usuario-time-compras", usuarioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("usuarios").select("time_compras").eq("id", usuarioId).maybeSingle();
      if (error) throw error;
      return data?.time_compras === true;
    },
    staleTime: 60_000,
  });
  const permissoes = permissoesComTimeCompras(perfil?.permissoes, timeCompras);

  const tem = (key: string): boolean => {
    if (!usuarioLogado) return false;
    return temPermissao(acessoTotal, permissoes, key, cargo?.nome);
  };

  /**
   * Retorna true se o usuário tem QUALQUER permissão do módulo
   * (chave exata ou qualquer subchave começando com `${prefix}.`).
   * Usado para decidir se um item de menu deve aparecer.
   */
  const temModulo = (prefix: string): boolean => {
    if (!usuarioLogado) return false;
    return temPermissaoNoModulo(acessoTotal, permissoes, prefix, cargo?.nome);
  };

  return { tem, temModulo, acessoTotal, isDiretor, editaRpQualquerStatus, perfil, usuarioLogado };
}
