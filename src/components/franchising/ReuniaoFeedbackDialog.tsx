import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { Reuniao } from '@/hooks/useReunioesFranqueados';

interface ReuniaoFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reuniao: Reuniao | null;
  onSubmit: (id: string, feedback: string) => void;
}

export function ReuniaoFeedbackDialog({ open, onOpenChange, reuniao, onSubmit }: ReuniaoFeedbackDialogProps) {
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);

  if (!reuniao) return null;

  const npsLink = `https://franqueados.clubefive.com.br/nps/${reuniao.nps_token}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;
    onSubmit(reuniao.id, feedback);
    setFeedback('');
    onOpenChange(false);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(npsLink);
    setCopied(true);
    toast.success('Link copiado!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Finalizar Reunião</DialogTitle>
          <DialogDescription>
            Preencha o feedback da reunião e envie o link de avaliação para o franqueado.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Feedback da reunião *</Label>
            <Textarea
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              placeholder="Como foi a reunião? Pontos abordados, próximos passos..."
              rows={4}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Link de avaliação NPS</Label>
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-md border border-input bg-muted/50 px-3 py-2 text-sm text-muted-foreground truncate">
                {npsLink}
              </div>
              <Button type="button" variant="outline" size="icon" onClick={copyLink}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Envie este link para o franqueado avaliar a reunião.</p>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!feedback.trim()}>Finalizar Reunião</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
