/**
 * Dispara uma tarefa sem prender a resposta da requisição (ex.: aviso de WhatsApp, que aguarda
 * o intervalo de segurança por minutos). A falha é só registrada: quem chamou já gravou os dados.
 * No servidor Node de produção a tarefa segue até o fim depois da resposta.
 */
export function emSegundoPlano(rotulo: string, tarefa: () => Promise<unknown>): void {
  void (async () => {
    try {
      await tarefa();
    } catch (erro) {
      console.warn(`${rotulo}: tarefa em segundo plano falhou.`, erro instanceof Error ? erro.message : erro);
    }
  })();
}
