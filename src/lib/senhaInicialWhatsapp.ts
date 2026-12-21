// Envio da senha inicial ao usuário por WhatsApp.
// A senha nunca entra em tabela, fila, auditoria, token ou log: existe só na memória da tela,
// no corpo da chamada (HTTPS) e na mensagem entregue ao telefone cadastrado do usuário.

// Endereço de acesso exigido pelo dono do sistema em toda mensagem de senha.
export const ENDERECO_SGM = "https://app.lasant.com.br";

export function mensagemSenhaInicial(d: { nome: string; email: string; senha: string }): string {
  const primeiroNome = d.nome.trim().split(/\s+/)[0] ?? "";
  return [
    "*SGM Lasant - Acesso ao sistema*",
    "",
    primeiroNome ? `Olá, ${primeiroNome}.` : "Olá.",
    "Seu acesso ao SGM foi liberado.",
    "",
    `Endereço de acesso: ${ENDERECO_SGM}`,
    `E-mail: ${d.email.trim()}`,
    `Senha inicial: ${d.senha}`,
    "",
    "Por segurança, troque a senha no primeiro acesso, não a compartilhe e apague esta mensagem depois de entrar.",
  ].join("\n");
}

/** Só número de pessoa com DDI e DDD; grupo nunca recebe senha. */
export function telefoneValidoParaSenha(telefone: unknown): boolean {
  const texto = String(telefone ?? "").trim();
  if (texto.includes("@") || /^\d{8,15}-\d{8,12}$/.test(texto)) return false;
  const digitos = texto.replace(/\D/g, "");
  return digitos.length >= 10 && digitos.length <= 13;
}

/**
 * Mensagem de erro que pode ser registrada e mostrada: mantém só o código devolvido pelo
 * provedor. A resposta dele pode repetir o texto enviado, que contém a senha.
 */
export function erroSeguroEnvioSenha(erro: unknown): string {
  const bruto = erro instanceof Error ? erro.message : String(erro ?? "");
  const codigo = /PlugSend text \[(\d{3})\]/.exec(bruto)?.[1];
  return codigo
    ? `O WhatsApp recusou o envio (código ${codigo}).`
    : "Não foi possível enviar a senha por WhatsApp.";
}
