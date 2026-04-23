import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GraduationCap } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";

const STORAGE_KEY = "feature_seen_profissionalizante_v2";

export function ProfissionalizanteAnnouncementPopup() {
  const { user, isFranqueado, isAdmin, loading, dataLoaded } = useAuth();
  const { hasModulo, loading: modulosLoading } = useEscolaModulos();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading || !dataLoaded || !user || modulosLoading) return;
    // Só franqueados e admins (mesma regra do popup atual)
    if (!isFranqueado && !isAdmin) return;
    if (isAdmin && !isFranqueado) return;

    if (!hasModulo("profissionalizante")) return;

    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) setOpen(true);
  }, [user, isFranqueado, isAdmin, loading, dataLoaded, modulosLoading, hasModulo]);

  const handleClose = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
  };

  const handleGoToPage = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
    navigate("/profissionalizante");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center">Novidade: Profissionalizante completo</DialogTitle>
          <DialogDescription className="text-center">
            O módulo Profissionalizante agora é independente, com sidebar dedicada e suítes completas
            de gestão pedagógica (turmas, calendário semanal, chamada e frequência) e financeira
            (mensalidades, parcelas, recebimentos e despesas) — tudo separado dos dashboards do curso de idiomas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={handleGoToPage} className="w-full">
            Conhecer agora
          </Button>
          <Button variant="ghost" onClick={handleClose} className="w-full">
            Entendi, depois exploro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
