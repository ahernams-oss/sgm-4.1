import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";
import RotaProtegida from "@/components/RotaProtegida";
import PainelSmartSsOs from "@/components/engenharia/PainelSmartSsOs";

export const Route = createFileRoute("/engenharia/painel-smart-ssos")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    cliente: typeof s["cliente"] === "string" ? s["cliente"] : "",
    busca: typeof s["busca"] === "string" ? s["busca"] : "",
    tipo: typeof s["tipo"] === "string" ? s["tipo"] : "Todos",
    etapa: typeof s["etapa"] === "string" ? s["etapa"] : "Todas",
    pagina: typeof s["pagina"] === "number" && Number.isFinite(s["pagina"]) ? Math.max(1, Math.floor(s["pagina"])) : 1,
  }),
  head: () => ({ meta: [
    { title: "Painel SMART SS / OS — SGM Lasant" },
    { name: "description", content: "Acompanhamento de solicitações e ordens de serviço por cliente e etapa, somente para consulta." },
    { property: "og:title", content: "Painel SMART SS / OS — SGM Lasant" },
    { property: "og:description", content: "Indicadores e cartões de SS e OS por etapa." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PainelRoute,
});

function PainelRoute() {
  return <App><RotaProtegida perm="painel_smart_ssos"><PainelSmartSsOs /></RotaProtegida></App>;
}