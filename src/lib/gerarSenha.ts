import { passwordSchema } from "./passwordPolicy";

export const TAMANHO_SENHA_GERADA = 10;

// Sem caracteres que se confundem ao ditar ou copiar (0/O, 1/l/I).
const MAIUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const MINUSCULAS = "abcdefghijkmnpqrstuvwxyz";
const NUMEROS = "23456789";
const ESPECIAIS = "@#$%&*!?";
const TODOS = MAIUSCULAS + MINUSCULAS + NUMEROS + ESPECIAIS;

/** Inteiro uniforme em [0, max) a partir do gerador criptográfico do navegador. */
function inteiroAleatorio(max: number): number {
  const limite = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const valor = buffer[0] ?? 0;
    if (valor < limite) return valor % max;
  }
}

function sortear(alfabeto: string): string {
  return alfabeto.charAt(inteiroAleatorio(alfabeto.length));
}

/**
 * Gera uma senha de 10 caracteres que atende à política do SGM:
 * ao menos uma maiúscula, uma minúscula, um número e um caractere especial.
 */
export function gerarSenha(): string {
  const caracteres = [sortear(MAIUSCULAS), sortear(MINUSCULAS), sortear(NUMEROS), sortear(ESPECIAIS)];
  while (caracteres.length < TAMANHO_SENHA_GERADA) caracteres.push(sortear(TODOS));
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = inteiroAleatorio(i + 1);
    const atual = caracteres[i] ?? "";
    caracteres[i] = caracteres[j] ?? "";
    caracteres[j] = atual;
  }
  const senha = caracteres.join("");
  return passwordSchema.safeParse(senha).success ? senha : gerarSenha();
}
