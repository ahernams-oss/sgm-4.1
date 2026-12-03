const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const PERMITIDOS = ["diretor geral", "coordenador administrativo", "gerente executivo"];
/** Cargos que podem reverter aprovação e cancelar Requisição de Pessoal. */
export const podeReverterCancelarRP = (cargoNome?: string | null) => {
  if (!cargoNome) return false;
  const n = norm(cargoNome);
  return PERMITIDOS.some((p) => n === p || n.startsWith(p + " "));
};
