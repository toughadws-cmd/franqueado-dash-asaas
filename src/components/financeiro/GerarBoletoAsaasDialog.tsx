import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useGerarBoletoAsaas } from '@/hooks/useAsaasBoleto';

interface GerarBoletoAsaasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receita: any | null;          // receita selecionada (com .alunos)
}

export function GerarBoletoAsaasDialog({ open, onOpenChange, receita }: GerarBoletoAsaasDialogProps) {
  const aluno = receita?.alunos;
  const useResp = !!(aluno?.responsavel_nome && aluno?.responsavel_cpf);
  const emailExistente = useResp ? aluno?.responsavel_email : aluno?.email;

  const [email, setEmail] = useState('');
  const gerar = useGerarBoletoAsaas();

  useEffect(() => { setEmail(emailExistente || ''); }, [emailExistente, open]);

  if (!receita) return null;

  const pagadorNome = useResp ? aluno?.responsavel_nome : aluno?.nome;
  const pagadorCpf = useResp ? aluno?.responsavel_cpf : aluno?.cpf;

  const emailFormatoOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = () => {
    const overrideEmail = !emailExistente && email ? email : undefined;
    gerar.mutate(
      { receitaId: receita.id, emailOverride: overrideEmail },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Gerar boleto Asaas</DialogTitle>
          <DialogDescription>
            Vamos cobrar via boleto + PIX (link único) na conta da escola.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="rounded-md border p-3 space-y-1">
            <div><span className="text-muted-foreground">Aluno: </span>{aluno?.nome || '—'}</div>
            <div><span className="text-muted-foreground">Pagador: </span>{pagadorNome || '—'} {useResp && <span className="text-xs text-muted-foreground">(responsável)</span>}</div>
            <div><span className="text-muted-foreground">CPF: </span>{pagadorCpf || <span className="text-destructive">faltando</span>}</div>
            <div><span className="text-muted-foreground">Valor: </span>R$ {Number(receita.valor).toFixed(2)}</div>
            <div><span className="text-muted-foreground">Vencimento: </span>{receita.data_vencimento}</div>
          </div>

          {!emailExistente && (
            <div className="space-y-1">
              <Label htmlFor="email-pagador">
                Email do {useResp ? 'responsável' : 'aluno'} <span className="text-muted-foreground">(opcional)</span>
              </Label>
              <Input
                id="email-pagador"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@exemplo.com"
              />
              <p className="text-xs text-muted-foreground">
                Salvo no cadastro do {useResp ? 'responsável' : 'aluno'} para uso futuro. O Asaas não envia notificação.
              </p>
            </div>
          )}

          {emailExistente && (
            <div className="text-xs text-muted-foreground">
              Email já cadastrado: <span className="font-medium">{emailExistente}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            onClick={handleSubmit}
            disabled={gerar.isPending || !pagadorCpf || !emailFormatoOk}
          >
            {gerar.isPending ? 'Gerando…' : 'Gerar boleto'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
