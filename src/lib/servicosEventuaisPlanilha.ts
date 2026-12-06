import { numeroEventual, servicoEventualSchema, type ServicoEventualEntrada } from "@/lib/servicosEventuais";

export const colunasEventuais = ["Grupo", "Subgrupo", "Item", "Discriminação", "Unidade", "Quantidade", "Preço unitário (R$)", "CITL (%)", "Referência"] as const;
export type ConferenciaEventual = { linha: number; item: string; descricao: string; situacao: "Novo" | "Ignorado" | "Erro"; motivo: string; entrada?: ServicoEventualEntrada };
const texto = (valor: unknown) => String(valor ?? "").trim();

export function conferirEventuais(dados: unknown[][], clienteId: string, contratoId: string, existentes: string[]): ConferenciaEventual[] {
  const cabecalho = dados[0];
  if (!cabecalho || colunasEventuais.some((c, i) => texto(cabecalho[i]) !== c)) throw new Error("Use os cabeçalhos da planilha modelo, na mesma ordem.");
  const preenchidas = dados.slice(1).map((valores, i) => ({ valores, linha: i + 2 })).filter(r => r.valores.some(v => texto(v) !== ""));
  if (!preenchidas.length || preenchidas.length > 500) throw new Error("Informe de 1 a 500 itens por importação.");
  const vistos = new Set(existentes);
  return preenchidas.map(({ valores: v, linha }) => {
    const base = { linha, item: texto(v[2]), descricao: texto(v[3]) };
    const validado = servicoEventualSchema.safeParse({ cliente_id: clienteId, contrato_id: contratoId, grupo: texto(v[0]), subgrupo: texto(v[1]), item: base.item, discriminacao: base.descricao, unidade: texto(v[4]), quantidade: texto(v[5]) ? numeroEventual(texto(v[5])) : NaN, preco_unitario: texto(v[6]) ? numeroEventual(texto(v[6])) : NaN, citl_percentual: texto(v[7]) ? numeroEventual(texto(v[7]).replace(/%$/, "")) : NaN, referencia: texto(v[8]) });
    if (!validado.success) return { ...base, situacao: "Erro", motivo: `Confira ${validado.error.issues[0]?.path.join(" ") ?? "os campos"}: ${validado.error.issues[0]?.message ?? "valor inválido"}` };
    if (vistos.has(validado.data.item)) return { ...base, situacao: "Ignorado", motivo: "Item já cadastrado neste contrato ou repetido na planilha." };
    vistos.add(validado.data.item);
    return { ...base, situacao: "Novo", motivo: "Pronto para importar.", entrada: validado.data };
  });
}

export async function lerPlanilhaEventuais(file: File) {
  if (!/\.xlsx$/i.test(file.name)) throw new Error("Selecione uma planilha XLSX.");
  if (file.size > 5 * 1024 * 1024) throw new Error("A planilha deve ter até 5 MB.");
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellFormula: true });
  const sheet = wb.Sheets["Serviços Eventuais"];
  if (!sheet) throw new Error('Preencha a aba "Serviços Eventuais" da planilha modelo.');
  if (Object.values(sheet).some(c => c && typeof c === "object" && "f" in c && c.f)) throw new Error("Remova as fórmulas da aba de importação; informe somente valores.");
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: true });
}