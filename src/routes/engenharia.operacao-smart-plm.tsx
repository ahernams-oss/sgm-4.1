import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";

export const Route = createFileRoute("/engenharia/operacao-smart-plm")({
  ssr: false,
  head: () => ({ meta: [
    { title: "SMART PLANO — SGM Lasant" },
    { name: "description", content: "Execução em campo dos planos de manutenção Lasant: atividades, quantidades executadas, fotos e histórico." },
    { property: "og:title", content: "SMART PLANO — SGM Lasant" },
    { property: "og:description", content: "Acompanhamento e registro das atividades dos planos de manutenção Lasant." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: App,
});