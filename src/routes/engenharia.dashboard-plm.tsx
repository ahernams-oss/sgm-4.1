import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";

export const Route = createFileRoute("/engenharia/dashboard-plm")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Dashboard PLM — SGM Lasant" },
    { name: "description", content: "Acompanhamento dos planos de manutenção Lasant, atividades atrasadas, próximas manutenções e histórico de execuções." },
    { property: "og:title", content: "Dashboard PLM — SGM Lasant" },
    { property: "og:description", content: "Indicadores e acompanhamento de atividades e execuções por plano de manutenção." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: App,
});