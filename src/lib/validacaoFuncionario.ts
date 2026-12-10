import { isValidCPF } from "@/lib/validators";

type DadosCadastroFuncionario = {
  nome: string;
  cpf: string;
  dataNascimento: string;
  cargoId: string;
};

export function erroValidacaoFuncionario(form: DadosCadastroFuncionario): string | null {
  if (!form.nome.trim()) return "Informe o nome.";
  if (form.cpf.trim() && !isValidCPF(form.cpf)) {
    return "CPF inválido. Verifique o número informado.";
  }
  return null;
}
