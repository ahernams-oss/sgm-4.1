import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";

export const Route = createFileRoute("/portal/funcionario/campanha")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Campanha | Portal de RH Lasant" },
      { name: "description", content: "Área de campanhas do Portal de RH Lasant." },
      { property: "og:title", content: "Campanha | Portal de RH Lasant" },
      { property: "og:description", content: "Área de campanhas do Portal de RH Lasant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});