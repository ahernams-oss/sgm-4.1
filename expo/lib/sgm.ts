import { ApiError } from "./api.gen";
import { BackendUnavailableError } from "./lovable-api";

// Respostas fixas do servidor em inglês, que não devem aparecer para o usuário.
const GENERICAS = new Set([
  "Not found", "Not allowed", "Already exists", "Sign-in required", "Invalid input",
  "Internal error", "Update required", "Input is not valid JSON",
]);

/** Texto em linguagem simples para uma falha; nunca mostra código nem detalhe técnico. */
export function mensagemErro(erro: unknown, padrao: string): string {
  if (erro instanceof BackendUnavailableError) return "O SGM não está disponível nesta prévia.";
  if (erro instanceof ApiError) {
    const corpo = erro.body as { error?: unknown } | null;
    const texto = typeof corpo?.error === "string" ? corpo.error : "";
    // A mensagem escrita pelo SGM vem primeiro: na entrada, o 401 traz "Credenciais inválidas...".
    if (texto && !GENERICAS.has(texto) && erro.status < 500) return texto;
    if (erro.status === 401) return "Sua sessão expirou. Saia e entre novamente.";
    if (erro.status === 403) return "Seu perfil não dá acesso a esta informação.";
  }
  return padrao;
}

export function dataCurta(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function moeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
