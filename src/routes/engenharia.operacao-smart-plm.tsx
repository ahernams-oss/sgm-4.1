import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";

export const Route = createFileRoute("/engenharia/operacao-smart-plm")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Operação SMART PLM — SGM Lasant" },
    { name: "description", content: "Operação dos planos de manutenção Lasant: atividades, agenda, checklist e histórico de execução." },
    { property: "og:title", content: "Operação SMART PLM — SGM Lasant" },
    { property: "og:description", content: "Acompanhamento e registro das atividades dos planos de manutenção Lasant." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: App,
});