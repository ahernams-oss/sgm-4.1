import { createFileRoute } from "@tanstack/react-router";
import App from "@/App";

export const Route = createFileRoute("/rh/cesta-natal")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Cesta de Natal | SGM Lasant" },
      { name: "description", content: "Cartões com QR Code e registro de retirada da cesta de Natal dos colaboradores." },
      { property: "og:title", content: "Cesta de Natal | SGM Lasant" },
      { property: "og:description", content: "Gere cartões e registre a retirada da cesta de Natal pelo celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});
