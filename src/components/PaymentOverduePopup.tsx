import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface OverdueSchool {
  escolaNome: string;
  valor: number;
}

export function PaymentOverduePopup() {
  const { isFranqueado, escolaIds, loading, dataLoaded, isSuperAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [overdueSchools, setOverdueSchools] = useState<OverdueSchool[]>([]);

  useEffect(() => {
    if (loading || !dataLoaded || !isFranqueado || isSuperAdmin || escolaIds.length === 0) return;
    if (sessionStorage.getItem('payment_overdue_dismissed')) return;

    const check = async () => {
      const now = new Date();
      const mes = now.getMonth() + 1;
      const ano = now.getFullYear();

      const [{ data: assinaturas }, { data: pagamentos }, { data: escolas }] = await Promise.all([
        supabase.from('escola_assinaturas').select('*').in('escola_id', escolaIds),
        supabase.from('escola_assinatura_pagamentos').select('*').eq('mes', mes).eq('ano', ano).in('escola_id', escolaIds),
        supabase.from('escolas').select('id, nome, bloqueada').in('id', escolaIds),
      ]);

      if (!assinaturas || !escolas) return;

      const overdue: OverdueSchool[] = [];

      for (const escola of escolas) {
        if ((escola as any).bloqueada) continue;
        const assinatura = assinaturas.find(a => a.escola_id === escola.id);
        if (!assinatura) continue;
        const mesInicio = assinatura.mes_inicio || 1;
        if (mes < mesInicio) continue;
        const pag = pagamentos?.find(p => p.escola_id === escola.id);
        if (pag?.pago) continue;
        const dia = assinatura.dia_vencimento || 10;
        const vencimento = new Date(ano, mes - 1, dia);
        if (now > vencimento) {
          overdue.push({
            escolaNome: escola.nome,
            valor: assinatura.valor_mensalidade,
          });
        }
      }

      if (overdue.length > 0) {
        setOverdueSchools(overdue);
        setOpen(true);
      }
    };

    check();
  }, [isFranqueado, escolaIds, loading, dataLoaded, isSuperAdmin]);

  const handleClose = () => {
    sessionStorage.setItem('payment_overdue_dismissed', 'true');
    setOpen(false);
  };

  if (overdueSchools.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <DialogTitle>Pagamento em aberto</DialogTitle>
          </div>
          <DialogDescription className="pt-2">
            {overdueSchools.length === 1
              ? 'A mensalidade do sistema da sua unidade está em atraso. Regularize o pagamento para evitar restrições.'
              : 'As mensalidades do sistema das suas unidades estão em atraso. Regularize os pagamentos para evitar restrições.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          {overdueSchools.map((s) => (
            <div key={s.escolaNome} className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-sm font-medium">{s.escolaNome}</span>
              <span className="text-sm font-semibold text-destructive">
                R$ {s.valor.toFixed(2).replace('.', ',')}
              </span>
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button onClick={handleClose} className="w-full">Entendi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
