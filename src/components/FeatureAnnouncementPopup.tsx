import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "feature_seen_acessos_colaboradores";

export function FeatureAnnouncementPopup() {
  const { user, isFranqueado, isAdmin, loading, dataLoaded } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading || !dataLoaded || !user) return;
    if (!isFranqueado && !isAdmin) return;
    // Only show for franqueados (not pure admins)
    if (isAdmin && !isFranqueado) return;

    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) setOpen(true);
  }, [user, isFranqueado, isAdmin, loading, dataLoaded]);

  const handleClose = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
  };

  const handleGoToPage = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
    navigate("/consultores/acessos");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center">Nova funcionalidade: Acessos de Colaboradores</DialogTitle>
          <DialogDescription className="text-center">
            Agora você pode personalizar individualmente o que cada colaborador da sua unidade pode visualizar. 
            Controle o acesso a informações sensíveis como faturamento, inadimplência, receitas, despesas e comissões.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={handleGoToPage} className="w-full">
            Configurar agora
          </Button>
          <Button variant="ghost" onClick={handleClose} className="w-full">
            Entendi, depois configuro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
