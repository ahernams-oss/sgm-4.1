export const CAMPOS_BDI_CONTRATO = [
  { chave: "bdiGeral", nome: "BDI Geral" },
  { chave: "bdiMaterial", nome: "BDI Material" },
  { chave: "bdiServicos", nome: "BDI Serviços" },
  { chave: "bdiEspecial", nome: "BDI Especial" },
] as const;

export type CampoBdiContrato = typeof CAMPOS_BDI_CONTRATO[number]["chave"];
export type BdisContrato = Partial<Record<CampoBdiContrato, string>>;

export function validarBdi(valor: string, nome = "BDI"): string | undefined {
  if (!valor.trim()) return undefined;
  const numero = Number(valor.replace(",", "."));
  if (!Number.isFinite(numero)) return `${nome} deve ser um número.`;
  if (numero > 100) return `${nome} deve ser um percentual de até 100.`;
  return undefined;
}

export function primeiroBdiInformado(valores: unknown[]): number | undefined {
  for (const valor of valores) {
    if (valor == null || String(valor).trim() === "") continue;
    const numero = Number(String(valor).replace(",", "."));
    if (Number.isFinite(numero)) return numero;
  }
  return undefined;
}

export function validarBdisContrato(valores: BdisContrato) {
  const erros: Partial<Record<CampoBdiContrato, string>> = {};
  for (const { chave, nome } of CAMPOS_BDI_CONTRATO) {
    const erro = validarBdi(valores[chave] ?? "", nome);
    if (erro) erros[chave] = erro;
  }
  return erros;
}