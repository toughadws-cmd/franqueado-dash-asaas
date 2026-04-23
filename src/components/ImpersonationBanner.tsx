import { useImpersonation } from "@/contexts/ImpersonationContext";
import { Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  franqueado: "Franqueado",
  consultor: "Consultor",
  professor: "Professor",
  adm: "ADM",
  coordenador_pedagogico: "Coord. Pedagógico",
};

export function ImpersonationBanner() {
  const { isImpersonating, impersonatedRole, stopImpersonation } = useImpersonation();

  if (!isImpersonating || !impersonatedRole) return null;

  return (
    <div className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-1.5 text-sm font-medium text-amber-950">
      <Eye className="h-4 w-4" />
      <span>Visualizando como <strong>{ROLE_LABELS[impersonatedRole] || impersonatedRole}</strong></span>
      <Button
        variant="ghost"
        size="sm"
        onClick={stopImpersonation}
        className="h-6 gap-1 rounded-full bg-amber-600/30 px-2 text-xs text-amber-950 hover:bg-amber-600/50 hover:text-amber-950"
      >
        <X className="h-3 w-3" />
        Voltar ao Admin
      </Button>
    </div>
  );
}
