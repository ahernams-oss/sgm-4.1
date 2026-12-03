import type { PlanoAtividade } from "@/contexts/PlanosManutencaoContext";

export function buscarPlm(texto: string, busca: string): boolean {
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return normalizar(busca).trim().split(/\s+/).every(t => normalizar(texto).includes(t));
}

export function atividadePlmAtrasada(a: Pick<PlanoAtividade, "status" | "proxima_execucao">, hoje: string): boolean {
  return a.status !== "Concluída" && (a.status === "Atrasada" || Boolean(a.proxima_execucao && a.proxima_execucao.slice(0, 10) < hoje));
}

export function proximaExecucaoPlm(data: string, periodicidade: string): string {
  const dias: Record<string, number> = { "Diária": 1, "Semanal": 7, "Quinzenal": 15, "Mensal": 30, "Bimestral": 60, "Trimestral": 90, "Semestral": 180, "Anual": 365 };
  const d = new Date(`${data}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + (dias[periodicidade] || 30));
  return d.toISOString().slice(0, 10);
}

export function dataPlmHoje(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function exibirDataPlm(data: string): string {
  const civil = data.slice(0, 10);
  const partes = civil.split("-");
  return partes.length === 3 ? partes.reverse().join("/") : "—";
}