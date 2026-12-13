import { Gift } from "lucide-react";
import PortalLayout from "@/components/portal/PortalLayout";
import { Card, CardContent } from "@/components/ui/card";

export default function PortalFuncCampanha() {
  return (
    <PortalLayout requireTipo="funcionario">
      <h1 className="text-xl sm:text-2xl font-semibold mb-4 flex items-center gap-2">
        <Gift className="w-6 h-6" /> Campanha
      </h1>
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">
          O conteúdo desta aba será disponibilizado em breve.
        </CardContent>
      </Card>
    </PortalLayout>
  );
}