// Confere a senha do próprio usuário do SGM antes de uma ação sensível.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { compare } from "@/lib/edge/bcrypt";

export async function senhaUsuarioConfere(usuarioId: string, senha: string): Promise<boolean> {
  if (!senha) return false;
  const { data: cred, error } = await supabaseAdmin.from("usuarios_credenciais").select("senha").eq("usuario_id", usuarioId).maybeSingle();
  if (error || !cred?.senha) return false;
  const hash = String(cred.senha);
  return /^\$2[aby]\$/.test(hash) ? compare(senha, hash) : senha.trim() === hash.trim();
}
