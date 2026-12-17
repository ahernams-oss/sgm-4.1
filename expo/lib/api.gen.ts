// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface AprovarSolicitacaoInput {
  id: string;
  prioridade: "Normal" | "Urgente" | "Emergencial";
  ressalva?: string;
}
export interface AprovarSolicitacaoOutput {
  situacao: string;
  ordemNumero: string;
  avisoEmergencia: string;
}
export function aprovarSolicitacao(input: AprovarSolicitacaoInput): Promise<AprovarSolicitacaoOutput> {
  const { id, ...rest } = input;
  return api.post<AprovarSolicitacaoOutput>(`/api/public/app/solicitacoes/${encodeURIComponent(String(id))}/aprovar`, rest);
}

export interface EntrarSgmInput {
  email: string;
  senha: string;
}
export interface EntrarSgmOutput {
  tokenHash: string;
  email: string;
  nome: string;
}
export function entrarSgm(input: EntrarSgmInput): Promise<EntrarSgmOutput> {
  return api.post<EntrarSgmOutput>(`/api/public/app/entrar`, input);
}

export interface ListarOrdensInput {
  situacao?: string;
  busca?: string;
}
export interface ListarOrdensOutput {
  ordens: {
    id: string;
    numero: string;
    solicitacao: string;
    cliente: string;
    local: string;
    descricao: string;
    situacao: string;
    prioridade: string;
    servico: string;
    criadaEm: string;
  }[];
}
export function listarOrdens(input: ListarOrdensInput = {}): Promise<ListarOrdensOutput> {
  return api.get<ListarOrdensOutput>(`/api/public/app/ordens` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListarSolicitacoesInput {
  situacao?: string;
  busca?: string;
}
export interface ListarSolicitacoesOutput {
  solicitacoes: {
    id: string;
    numero: string;
    cliente: string;
    local: string;
    descricao: string;
    situacao: string;
    prioridade: string;
    solicitante: string;
    criadaEm: string;
    fotos: number;
  }[];
}
export function listarSolicitacoes(input: ListarSolicitacoesInput = {}): Promise<ListarSolicitacoesOutput> {
  return api.get<ListarSolicitacoesOutput>(`/api/public/app/solicitacoes` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ObterOrdemInput {
  id: string;
}
export interface ObterOrdemOutput {
  id: string;
  numero: string;
  solicitacao: string;
  cliente: string;
  local: string;
  descricao: string;
  situacao: string;
  prioridade: string;
  servico: string;
  criadaEm: string;
  categoria: string;
  solicitante: string;
  inicio: string;
  termino: string;
  ressalva: string;
  conclusao: string;
  profissionais: string[];
  historico: {
    situacao: string;
    data: string;
    usuario: string;
  }[];
}
export function obterOrdem(input: ObterOrdemInput): Promise<ObterOrdemOutput> {
  const { id, ...rest } = input;
  return api.get<ObterOrdemOutput>(`/api/public/app/ordens/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ObterPerfilSgmOutput {
  nome: string;
  email: string;
  verSolicitacoes: boolean;
  verOrdens: boolean;
  aprovarSolicitacoes: boolean;
  limiteAprovacaoOs: number;
}
export function obterPerfilSgm(): Promise<ObterPerfilSgmOutput> {
  return api.get<ObterPerfilSgmOutput>(`/api/public/app/perfil`);
}

export interface ObterSolicitacaoInput {
  id: string;
}
export interface ObterSolicitacaoOutput {
  id: string;
  numero: string;
  cliente: string;
  local: string;
  descricao: string;
  situacao: string;
  prioridade: string;
  solicitante: string;
  criadaEm: string;
  fotos: number;
  tipo: string;
  equipamento: string;
  observacoes: string;
  ressalva: string;
  imagens: string[];
  historico: {
    situacao: string;
    data: string;
    usuario: string;
  }[];
  podeAprovar: boolean;
  motivoSemAprovacao: string;
}
export function obterSolicitacao(input: ObterSolicitacaoInput): Promise<ObterSolicitacaoOutput> {
  const { id, ...rest } = input;
  return api.get<ObterSolicitacaoOutput>(`/api/public/app/solicitacoes/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}
