import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MessageSquare, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface EnviarCobrancaDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  receita: any;
}

export function EnviarCobrancaDialog({ open, onOpenChange, receita }: EnviarCobrancaDialogProps) {
  const { user } = useAuth();
  const saldo = receita ? Number(receita.valor) - Number(receita.valor_pago || 0) : 0;
  const alunoNome = receita?.alunos?.nome || 'Aluno';
  const telefone = receita?.alunos?.responsavel_telefone || receita?.alunos?.telefone || '';
  const vencimento = receita ? format(new Date(receita.data_vencimento + 'T12:00:00'), 'dd/MM/yyyy') : '';
  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const defaultMsg = `Olá! Segue a cobrança referente a ${receita?.nome_tipo_custom || receita?.tipo || 'parcela'}.\n\nAluno: ${alunoNome}\nValor: ${fmtCurrency(saldo)}\nVencimento: ${vencimento}\n\nAgradecemos a atenção!`;
  const [mensagem, setMensagem] = useState(defaultMsg);

  const handleOpen = (v: boolean) => {
    if (v && receita) {
      setMensagem(defaultMsg);
    }
    onOpenChange(v);
  };

  const logCobranca = async () => {
    if (!receita) return;
    await supabase.from('financeiro_historico').insert({
      tipo: 'receita',
      lancamento_id: receita.id,
      escola_id: receita.escola_id,
      acao: 'cobranca_enviada',
      valor: saldo,
      observacoes: 'Cobrança enviada via WhatsApp',
      created_by: user?.id,
    } as any);
  };

  const handleWhatsApp = async () => {
    const phone = telefone.replace(/\D/g, '');
    if (!phone) {
      toast.error('Telefone não cadastrado para este aluno/responsável');
      return;
    }
    const url = `https://wa.me/55${phone}?text=${encodeURIComponent(mensagem)}`;
    window.open(url, '_blank');
    await logCobranca();
    toast.success('Cobrança enviada via WhatsApp');
    onOpenChange(false);
  };

  const handleEmail = async () => {
    await logCobranca();
    toast.info('Envio por e-mail será implementado em breve. Registro salvo no histórico.');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Enviar Cobrança</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
            <p><span className="text-muted-foreground">Aluno:</span> {alunoNome}</p>
            <p><span className="text-muted-foreground">Valor:</span> {fmtCurrency(saldo)}</p>
            <p><span className="text-muted-foreground">Vencimento:</span> {vencimento}</p>
          </div>

          <Textarea
            value={mensagem}
            onChange={e => setMensagem(e.target.value)}
            rows={5}
          />

          <div className="flex gap-2">
            <Button onClick={handleWhatsApp} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
              <MessageSquare className="h-4 w-4" /> WhatsApp
            </Button>
            <Button onClick={handleEmail} variant="outline" className="flex-1 gap-2">
              <Mail className="h-4 w-4" /> E-mail
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
