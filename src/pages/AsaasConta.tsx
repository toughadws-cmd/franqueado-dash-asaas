import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, AlertCircle, Building2, Wallet, Copy } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { useAsaasSubconta, useCriarSubconta, type SubcontaStatus } from '@/hooks/useAsaasSubconta';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const STATUS_LABEL: Record<SubcontaStatus, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  pendente: { label: 'Pendente', color: 'text-muted-foreground', icon: Clock },
  em_analise: { label: 'Em análise', color: 'text-amber-600', icon: Clock },
  aprovada: { label: 'Aprovada', color: 'text-emerald-600', icon: CheckCircle2 },
  rejeitada: { label: 'Rejeitada', color: 'text-destructive', icon: AlertCircle },
  bloqueada: { label: 'Bloqueada', color: 'text-destructive', icon: AlertCircle },
};

export default function AsaasConta() {
  const navigate = useNavigate();
  const { user, loading, dataLoaded, isAdmin, isFranqueado, escolaIds } = useAuth();
  const { escolas } = useEscolas();

  // gate
  useEffect(() => { if (!loading && !user) navigate('/auth', { replace: true }); }, [user, loading, navigate]);
  useEffect(() => {
    if (!loading && dataLoaded && user && !isAdmin && !isFranqueado) navigate('/', { replace: true });
  }, [loading, dataLoaded, user, isAdmin, isFranqueado, navigate]);

  // escolas que o usuario pode operar
  const minhasEscolas = useMemo(() => {
    if (!escolas) return [];
    if (isAdmin) return escolas;
    return escolas.filter((e: any) => escolaIds?.includes(e.id));
  }, [escolas, isAdmin, escolaIds]);

  const [escolaId, setEscolaId] = useState<string>('');
  useEffect(() => {
    if (!escolaId && minhasEscolas.length > 0) setEscolaId(minhasEscolas[0].id);
  }, [minhasEscolas, escolaId]);

  const { data: subconta, isLoading: loadingSub, refetch } = useAsaasSubconta(escolaId);

  if (loading || !dataLoaded) {
    return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-4xl px-6 py-3 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/area-franqueado')} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Button>
          <h1 className="text-lg font-semibold">Conta Asaas</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-6">
        {minhasEscolas.length > 1 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Escola</CardTitle>
              <CardDescription>Cada escola tem sua própria conta Asaas. Selecione qual configurar.</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={escolaId} onValueChange={setEscolaId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {minhasEscolas.map((e: any) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        {loadingSub && (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Carregando…</CardContent></Card>
        )}

        {!loadingSub && escolaId && (
          subconta
            ? <SubcontaStatusCard subconta={subconta} onRetry={() => refetch()} />
            : <CriarSubcontaCard escolaId={escolaId} onCreated={() => refetch()} />
        )}
      </main>
    </div>
  );
}

// ----------------------------------------------------------------------------
function SubcontaStatusCard({ subconta, onRetry }: { subconta: any; onRetry: () => void }) {
  const cfg = STATUS_LABEL[subconta.status as SubcontaStatus];
  const Icon = cfg.icon;
  const account = subconta.raw_response?.accountNumber;

  const copy = (v: string, label: string) => {
    navigator.clipboard.writeText(v);
    toast.success(`${label} copiado`);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" /> Conta Asaas
            </CardTitle>
            <CardDescription>Subconta vinculada a essa escola</CardDescription>
          </div>
          <Badge variant="outline" className={`gap-1 ${cfg.color}`}>
            <Icon className="h-3 w-3" /> {cfg.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {subconta.status === 'em_analise' && (
          <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
            <strong>Aguardando análise.</strong> O Asaas avalia em até 1 dia útil. Você receberá uma confirmação automática quando a conta for aprovada.
          </div>
        )}

        {subconta.status === 'rejeitada' && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm space-y-2">
            <div><strong>Cadastro rejeitado.</strong></div>
            {subconta.motivo_rejeicao && <div className="text-muted-foreground">Motivo: {subconta.motivo_rejeicao}</div>}
            <div className="text-xs">Corrija os dados e reenvie. (Edição em breve.)</div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <Field label="Razão social" value={subconta.razao_social} />
          <Field label="CPF/CNPJ" value={subconta.cpf_cnpj} />
          <Field label="Email" value={subconta.email} />
          <Field label="Telefone" value={subconta.telefone} />
          {subconta.wallet_id && (
            <Field label="Wallet ID" value={subconta.wallet_id}
              action={<Button variant="ghost" size="icon" onClick={() => copy(subconta.wallet_id, 'Wallet ID')} className="h-6 w-6"><Copy className="h-3 w-3" /></Button>} />
          )}
          {subconta.asaas_account_id && (
            <Field label="ID Asaas" value={subconta.asaas_account_id} />
          )}
        </div>

        {account && (
          <div className="rounded-md border p-3">
            <div className="text-xs uppercase text-muted-foreground mb-2 flex items-center gap-1">
              <Wallet className="h-3 w-3" /> Conta bancária
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <Field label="Agência" value={account.agency} />
              <Field label="Conta" value={account.account} />
              <Field label="Dígito" value={account.accountDigit} />
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onRetry}>Atualizar status</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({ label, value, action }: { label: string; value: any; action?: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium flex items-center gap-1 break-all">
        {value || <span className="text-muted-foreground">—</span>}{action}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
function CriarSubcontaCard({ escolaId, onCreated }: { escolaId: string; onCreated: () => void }) {
  const criar = useCriarSubconta();
  const [form, setForm] = useState({
    razao_social: '',
    nome_fantasia: '',
    cpf_cnpj: '',
    email: '',
    telefone: '',
    data_nascimento: '',
    renda_mensal: '',
    cep: '',
    endereco: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    estado: '',
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const onlyDigits = (v: string) => v.replace(/\D/g, '');

  const valid = useMemo(() => {
    const cpf = onlyDigits(form.cpf_cnpj);
    const tel = onlyDigits(form.telefone);
    const cep = onlyDigits(form.cep);
    return form.razao_social.trim().length >= 3
      && (cpf.length === 11 || cpf.length === 14)
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
      && (tel.length === 10 || tel.length === 11)
      && !!form.data_nascimento
      && Number(form.renda_mensal) > 0
      && cep.length === 8
      && form.endereco.trim().length > 0
      && form.numero.trim().length > 0
      && form.bairro.trim().length > 0
      && form.cidade.trim().length > 0
      && form.estado.trim().length === 2;
  }, [form]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    criar.mutate(
      {
        escola_id: escolaId,
        razao_social: form.razao_social.trim(),
        nome_fantasia: form.nome_fantasia.trim() || undefined,
        cpf_cnpj: onlyDigits(form.cpf_cnpj),
        email: form.email.trim(),
        telefone: onlyDigits(form.telefone),
        data_nascimento: form.data_nascimento,
        renda_mensal: Number(form.renda_mensal),
        cep: onlyDigits(form.cep),
        endereco: form.endereco.trim(),
        numero: form.numero.trim(),
        complemento: form.complemento.trim() || undefined,
        bairro: form.bairro.trim(),
        cidade: form.cidade.trim(),
        estado: form.estado.trim().toUpperCase(),
      },
      { onSuccess: () => onCreated() },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5" /> Criar conta Asaas
        </CardTitle>
        <CardDescription>
          Preencha os dados da escola/franqueado. Após o envio, o Asaas analisa em até 1 dia útil.
          Quando aprovada, você poderá emitir boletos com PIX e receber direto na conta.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Razão social *</Label>
            <Input value={form.razao_social} onChange={set('razao_social')} placeholder="Razão social ou nome completo" />
          </div>
          <div>
            <Label>Nome fantasia</Label>
            <Input value={form.nome_fantasia} onChange={set('nome_fantasia')} />
          </div>
          <div>
            <Label>CPF ou CNPJ *</Label>
            <Input value={form.cpf_cnpj} onChange={set('cpf_cnpj')} placeholder="só números" />
          </div>
          <div>
            <Label>Email *</Label>
            <Input type="email" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <Label>Celular *</Label>
            <Input value={form.telefone} onChange={set('telefone')} placeholder="(11) 98765-4321" />
          </div>
          <div>
            <Label>Data de nascimento (PF) ou abertura (PJ) *</Label>
            <Input type="date" value={form.data_nascimento} onChange={set('data_nascimento')} />
          </div>
          <div>
            <Label>Renda/faturamento mensal (R$) *</Label>
            <Input type="number" step="0.01" value={form.renda_mensal} onChange={set('renda_mensal')} />
          </div>

          <div className="md:col-span-2 pt-2">
            <h3 className="text-sm font-semibold mb-2">Endereço</h3>
          </div>
          <div>
            <Label>CEP *</Label>
            <Input value={form.cep} onChange={set('cep')} placeholder="01310-100" />
          </div>
          <div>
            <Label>Endereço *</Label>
            <Input value={form.endereco} onChange={set('endereco')} />
          </div>
          <div>
            <Label>Número *</Label>
            <Input value={form.numero} onChange={set('numero')} />
          </div>
          <div>
            <Label>Complemento</Label>
            <Input value={form.complemento} onChange={set('complemento')} />
          </div>
          <div>
            <Label>Bairro *</Label>
            <Input value={form.bairro} onChange={set('bairro')} />
          </div>
          <div>
            <Label>Cidade *</Label>
            <Input value={form.cidade} onChange={set('cidade')} />
          </div>
          <div>
            <Label>UF *</Label>
            <Input value={form.estado} onChange={set('estado')} maxLength={2} placeholder="SP" />
          </div>

          <div className="md:col-span-2 flex justify-end pt-2">
            <Button type="submit" disabled={!valid || criar.isPending}>
              {criar.isPending ? 'Enviando…' : 'Enviar para análise'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
