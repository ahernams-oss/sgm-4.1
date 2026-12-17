import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// Uma única lista para as abas do iPhone, do Android e da Quick view.
export type AbaApp = {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

export const tabs: AbaApp[] = [
  { name: "index", title: "Solicitações", sf: { default: "tray", selected: "tray.fill" }, md: "inbox", web: "inbox" },
  { name: "ordens", title: "Ordens", sf: { default: "wrench.and.screwdriver", selected: "wrench.and.screwdriver.fill" }, md: "build", web: "build" },
  { name: "aprovacoes", title: "Aprovações", sf: { default: "checkmark.circle", selected: "checkmark.circle.fill" }, md: "check_circle", web: "check_circle" },
  { name: "conta", title: "Conta", sf: { default: "person.circle", selected: "person.circle.fill" }, md: "account_circle", web: "account_circle" },
];
