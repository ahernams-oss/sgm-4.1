import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

// Entrada do aplicativo: reaproveita a conferência de senha do site (bloqueio após 3 erros e
// registro em login_auditoria) e devolve só o necessário para o celular abrir a sessão.
export const Route = createFileRoute("/api/public/app/entrar")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "entrarSgm",
        public: true,
        input: z.object({ email: z.string().trim().min(3).max(200), senha: z.string().min(1).max(200) }),
        output: z.object({ tokenHash: z.string(), email: z.string(), nome: z.string() }),
        handler: async ({ input, request }) => {
          const { edgeFunctions } = await import("@/lib/edge/registry");
          const carregar = edgeFunctions["auth-login"];
          if (!carregar) throw new Error("auth-login ausente");
          const headers = new Headers({ "Content-Type": "application/json" });
          for (const nome of ["x-forwarded-for", "cf-connecting-ip", "x-real-ip", "user-agent"]) {
            const valor = request.headers.get(nome);
            if (valor) headers.set(nome, valor);
          }
          const mod = await carregar();
          const resposta = await mod.default(
            new Request(request.url, { method: "POST", headers, body: JSON.stringify(input) }),
          );
          const dados = (await resposta.json().catch(() => null)) as
            | { error?: string; tokenHash?: string | null; email?: string; usuario?: { nome?: string | null } }
            | null;
          if (!resposta.ok || !dados?.usuario) {
            const status = resposta.status >= 400 && resposta.status < 500 ? resposta.status : 409;
            throw apiError(status, dados?.error || "Não foi possível entrar agora. Tente novamente.");
          }
          if (!dados.tokenHash || !dados.email) {
            throw apiError(409, "Não foi possível abrir sua sessão agora. Tente novamente.");
          }
          return { tokenHash: dados.tokenHash, email: dados.email, nome: dados.usuario.nome ?? "" };
        },
      }),
    ),
  },
});
