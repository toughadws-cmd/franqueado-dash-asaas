import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon, BookOpen, Building2, User, DollarSign, Tag, CreditCard, Wallet, UserCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { DiscountPopover, DescontoInfo, DescontoTipo } from './DiscountPopover';

interface Escola {
  id: string;
  nome: string;
}

interface Livro {
  id: string;
  nome: string;
  preco_custo?: number | null;
}

interface Profile {
  user_id: string;
  nome: string;
}

interface Matricula {
  id: string;
  escola_id: string;
  livro_id: string | null;
  consultor_id: string | null;
  data_matricula: string;
  preco_original: number | null;
  preco_final: number | null;
  desconto_tipo: DescontoTipo | null;
  desconto_valor: number | null;
  taxa_matricula: number | null;
  mensalidade: number | null;
  is_placeholder?: boolean;
  nome_aluno?: string | null;
  cpf_aluno?: string | null;
  data_nascimento_aluno?: string | null;
  nome_responsavel?: string | null;
}

interface EditMatriculaDialogProps {
  matricula: Matricula | null;
  escolas: Escola[];
  livros: Livro[];
  userEscolaIds?: string[];
  isAdmin?: boolean;
  showProfitInfo?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: { 
    escola_id?: string; 
    livro_id?: string | null; 
    data_matricula?: string; 
    consultor_id?: string | null;
    preco_original?: number | null;
    preco_final?: number | null;
    desconto_tipo?: DescontoTipo | null;
    desconto_valor?: number | null;
    taxa_matricula?: number | null;
    mensalidade?: number | null;
    nome_aluno?: string | null;
    cpf_aluno?: string | null;
    data_nascimento_aluno?: string | null;
    nome_responsavel?: string | null;
  }) => Promise<{ error: unknown }>;
}

export function EditMatriculaDialog({
  matricula,
  escolas,
  livros,
  userEscolaIds = [],
  isAdmin = false,
  showProfitInfo = true,
  open,
  onOpenChange,
  onSave,
}: EditMatriculaDialogProps) {
  const [escolaId, setEscolaId] = useState<string>('');
  const [livroId, setLivroId] = useState<string>('');
  const [consultorId, setConsultorId] = useState<string>('');
  const [dataMatricula, setDataMatricula] = useState<Date | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [consultores, setConsultores] = useState<Profile[]>([]);
  
  // Financial fields
  const [precoVenda, setPrecoVenda] = useState<string>('');
  const [taxaMatricula, setTaxaMatricula] = useState<string>('');
  const [mensalidade, setMensalidade] = useState<string>('');
  const [desconto, setDesconto] = useState<DescontoInfo | null>(null);
  
  // Student data fields
  const [nomeAluno, setNomeAluno] = useState<string>('');
  const [cpfAluno, setCpfAluno] = useState<string>('');
  const [dataNascimentoAluno, setDataNascimentoAluno] = useState<string>('');
  const [nomeResponsavel, setNomeResponsavel] = useState<string>('');

  // Filter escolas based on user access
  const availableEscolas = isAdmin 
    ? escolas 
    : escolas.filter(e => userEscolaIds.includes(e.id));

  // Get selected livro for cost calculation
  const selectedLivro = livros.find(l => l.id === livroId);
  const precoCusto = selectedLivro?.preco_custo || 0;
  const precoVendaNum = parseFloat(precoVenda) || 0;
  
  // Calculate margin
  const margem = precoCusto > 0 && precoVendaNum > 0
    ? ((precoVendaNum - precoCusto) / precoCusto * 100).toFixed(1)
    : null;
  const lucro = precoVendaNum - precoCusto;
  
  // Calculate final price after discount
  const precoFinal = desconto?.precoFinal ?? precoVendaNum;

  // Idade do aluno (a partir de dataNascimentoAluno YYYY-MM-DD)
  const idadeAluno = (() => {
    if (!dataNascimentoAluno) return undefined;
    const [y, m, d] = dataNascimentoAluno.split('-').map(Number);
    if (!y || !m || !d) return undefined;
    const hoje = new Date();
    let i = hoje.getFullYear() - y;
    const mm = hoje.getMonth() - (m - 1);
    if (mm < 0 || (mm === 0 && hoje.getDate() < d)) i--;
    return i;
  })();
  const precisaResponsavel = idadeAluno !== undefined && idadeAluno < 18;

  // Fetch consultores linked to selected escola
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!escolaId) {
        setConsultores([]);
        return;
      }

      // Get user_ids linked to the selected escola
      const { data: escolaUsers } = await supabase
        .from('usuario_escolas')
        .select('user_id')
        .eq('escola_id', escolaId);

      if (!escolaUsers || escolaUsers.length === 0) {
        setConsultores([]);
        return;
      }

      const userIds = escolaUsers.map(eu => eu.user_id);

      // Get profiles for those users
      const { data } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .eq('ativo', true)
        .in('user_id', userIds)
        .order('nome');

      if (data) {
        setConsultores(data);
        // Reset consultor if not in new list
        if (consultorId && !data.some(c => c.user_id === consultorId)) {
          setConsultorId('');
        }
      }
    };
    fetchConsultores();
  }, [escolaId]);

  // Helper function to parse date string (YYYY-MM-DD) to local Date
  const parseDateString = (dateStr: string): Date => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  // Clear discount when price changes
  useEffect(() => {
    setDesconto(null);
  }, [precoVenda]);

  useEffect(() => {
    if (matricula) {
      setEscolaId(matricula.escola_id);
      setLivroId(matricula.livro_id || 'none');
      setConsultorId(matricula.consultor_id || '');
      setDataMatricula(parseDateString(matricula.data_matricula));
      
      // Set financial fields
      setPrecoVenda(matricula.preco_original?.toString() || '');
      setTaxaMatricula(matricula.taxa_matricula?.toString() || '');
      setMensalidade(matricula.mensalidade?.toString() || '');
      
      // Set student data fields
      setNomeAluno(matricula.nome_aluno || '');
      setCpfAluno(matricula.cpf_aluno || '');
      setDataNascimentoAluno(matricula.data_nascimento_aluno || '');
      setNomeResponsavel(((matricula as any).nome_responsavel as string) || '');
      
      // Set discount if exists
      if (matricula.desconto_tipo && matricula.desconto_valor !== null && matricula.preco_original !== null) {
        setDesconto({
          tipo: matricula.desconto_tipo,
          valor: matricula.desconto_valor,
          precoOriginal: matricula.preco_original,
          precoFinal: matricula.preco_final || matricula.preco_original,
        });
      } else {
        setDesconto(null);
      }
    }
  }, [matricula]);

  const handleSave = async () => {
    if (!matricula || !escolaId || !dataMatricula) return;
    // For non-placeholder matriculas, consultor is required
    if (!matricula.is_placeholder && !consultorId) return;

    setSaving(true);
    try {
      const updates: { 
        escola_id?: string; 
        livro_id?: string | null; 
        data_matricula?: string; 
        consultor_id?: string | null;
        preco_original?: number | null;
        preco_final?: number | null;
        desconto_tipo?: DescontoTipo | null;
        desconto_valor?: number | null;
        taxa_matricula?: number | null;
        mensalidade?: number | null;
        nome_aluno?: string | null;
        cpf_aluno?: string | null;
        data_nascimento_aluno?: string | null;
        nome_responsavel?: string | null;
      } = {};
      
      if (escolaId !== matricula.escola_id) {
        updates.escola_id = escolaId;
      }
      
      const newLivroId = livroId === 'none' ? null : livroId;
      if (newLivroId !== matricula.livro_id) {
        updates.livro_id = newLivroId;
      }

      if (consultorId !== matricula.consultor_id) {
        updates.consultor_id = consultorId;
      }
      
      // Format date using local components to avoid timezone issues
      const year = dataMatricula.getFullYear();
      const month = String(dataMatricula.getMonth() + 1).padStart(2, '0');
      const day = String(dataMatricula.getDate()).padStart(2, '0');
      const newDataMatricula = `${year}-${month}-${day}`;
      if (newDataMatricula !== matricula.data_matricula) {
        updates.data_matricula = newDataMatricula;
      }

      // Financial updates
      const newPrecoOriginal = precoVendaNum || null;
      if (newPrecoOriginal !== matricula.preco_original) {
        updates.preco_original = newPrecoOriginal;
      }

      const newPrecoFinal = desconto ? desconto.precoFinal : precoVendaNum || null;
      if (newPrecoFinal !== matricula.preco_final) {
        updates.preco_final = newPrecoFinal;
      }

      const newDescontoTipo = desconto?.tipo || null;
      if (newDescontoTipo !== matricula.desconto_tipo) {
        updates.desconto_tipo = newDescontoTipo;
      }

      const newDescontoValor = desconto?.valor ?? null;
      if (newDescontoValor !== matricula.desconto_valor) {
        updates.desconto_valor = newDescontoValor;
      }

      const newTaxaMatricula = parseFloat(taxaMatricula) || null;
      if (newTaxaMatricula !== matricula.taxa_matricula) {
        updates.taxa_matricula = newTaxaMatricula;
      }

      const newMensalidade = parseFloat(mensalidade) || null;
      if (newMensalidade !== matricula.mensalidade) {
        updates.mensalidade = newMensalidade;
      }

      // Student data updates
      const newNomeAluno = nomeAluno.trim() || null;
      if (newNomeAluno !== (matricula.nome_aluno || null)) {
        updates.nome_aluno = newNomeAluno;
      }

      const rawCpf = cpfAluno.replace(/\D/g, '') || null;
      if (rawCpf !== (matricula.cpf_aluno || null)) {
        updates.cpf_aluno = rawCpf;
      }

      const newDataNasc = dataNascimentoAluno || null;
      if (newDataNasc !== (matricula.data_nascimento_aluno || null)) {
        updates.data_nascimento_aluno = newDataNasc;
      }

      const newNomeResp = nomeResponsavel.trim() || null;
      const oldNomeResp = ((matricula as any).nome_responsavel as string | null | undefined) || null;
      if (newNomeResp !== oldNomeResp) {
        updates.nome_responsavel = newNomeResp;
      }

      if (Object.keys(updates).length > 0) {
        const { error } = await onSave(matricula.id, updates);
        if (!error) {
          onOpenChange(false);
        }
      } else {
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  };

  // Check if user can edit escola (only if they have access to multiple escolas or is admin)
  const canEditEscola = isAdmin || userEscolaIds.length > 1;
  const canSubmit = escolaId && dataMatricula && (consultorId || matricula?.is_placeholder) && (!matricula?.is_placeholder || nomeAluno.trim()) && (!precisaResponsavel || nomeResponsavel.trim());

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Matrícula</DialogTitle>
          <DialogDescription>
            Altere os dados da matrícula conforme necessário.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          {/* Escola */}
          <div className="grid gap-2">
            <Label htmlFor="escola" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Escola <span className="text-destructive">*</span>
            </Label>
            <Select
              value={escolaId}
              onValueChange={setEscolaId}
              disabled={!canEditEscola}
            >
              <SelectTrigger id="escola">
                <SelectValue placeholder="Selecione a escola" />
              </SelectTrigger>
              <SelectContent>
                {availableEscolas.map((escola) => (
                  <SelectItem key={escola.id} value={escola.id}>
                    {escola.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!canEditEscola && (
              <p className="text-xs text-muted-foreground">
                Você só tem acesso a uma escola
              </p>
            )}
          </div>

          {/* Data da Matrícula */}
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4" />
              Data da Matrícula <span className="text-destructive">*</span>
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !dataMatricula && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dataMatricula ? (
                    format(dataMatricula, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                  ) : (
                    <span>Selecione a data</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={dataMatricula}
                  onSelect={setDataMatricula}
                  locale={ptBR}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Dados do Aluno */}
          <Separator />
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <UserCircle className="h-4 w-4" />
            Dados do Aluno
            {matricula?.is_placeholder && (
              <span className="text-xs text-destructive font-normal">(preencha para ativar a matrícula)</span>
            )}
          </p>

          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              Nome do Aluno {matricula?.is_placeholder && <span className="text-destructive">*</span>}
            </Label>
            <Input
              placeholder="Nome completo do aluno"
              value={nomeAluno}
              onChange={(e) => setNomeAluno(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>CPF do Aluno</Label>
              <Input
                placeholder="000.000.000-00"
                value={cpfAluno}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 11);
                  const masked = v
                    .replace(/(\d{3})(\d)/, '$1.$2')
                    .replace(/(\d{3})(\d)/, '$1.$2')
                    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
                  setCpfAluno(masked);
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={dataNascimentoAluno}
                onChange={(e) => setDataNascimentoAluno(e.target.value)}
              />
            </div>
          </div>

          {(precisaResponsavel || nomeResponsavel) && (
            <div className="grid gap-2">
              <Label>
                Nome do Responsável {precisaResponsavel && <span className="text-destructive">*</span>}
              </Label>
              <Input
                placeholder="Nome completo do responsável"
                value={nomeResponsavel}
                onChange={(e) => setNomeResponsavel(e.target.value)}
              />
              {precisaResponsavel && (
                <p className="text-xs text-muted-foreground">
                  Obrigatório para alunos menores de 18 anos.
                </p>
              )}
            </div>
          )}

          <Separator />

          {/* Livro */}
          <div className="grid gap-2">
            <Label htmlFor="livro" className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Livro
            </Label>
            <Select value={livroId} onValueChange={setLivroId}>
              <SelectTrigger id="livro">
                <SelectValue placeholder="Selecione o livro" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Material incluso</SelectItem>
                {livros.map((livro) => (
                  <SelectItem key={livro.id} value={livro.id}>
                    {livro.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {showProfitInfo && selectedLivro && precoCusto > 0 && (
              <p className="text-xs text-muted-foreground">
                📦 Custo: {formatCurrency(precoCusto)}
              </p>
            )}
          </div>

          {/* Preço de Venda */}
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Preço de Venda do Material
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                  R$
                </span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={precoVenda}
                  onChange={(e) => setPrecoVenda(e.target.value)}
                  className="pl-10"
                />
              </div>
              <DiscountPopover
                precoOriginal={precoVendaNum || null}
                desconto={desconto ?? undefined}
                onApply={(d) => setDesconto(d ?? null)}
                disabled={precoVendaNum <= 0}
              />
            </div>
            {showProfitInfo && precoVendaNum > 0 && precoCusto > 0 && (
              <p className={cn(
                "text-xs",
                lucro >= 0 ? "text-green-600" : "text-red-600"
              )}>
                📈 Margem: {lucro >= 0 ? '+' : ''}{margem}% | Lucro: {formatCurrency(lucro)}
              </p>
            )}
            {desconto && (
              <p className="text-xs text-green-600 font-medium">
                ✓ Desconto aplicado: {formatCurrency(precoFinal)}
              </p>
            )}
          </div>

          <Separator />
          
          <p className="text-sm font-medium text-muted-foreground">Valores Opcionais</p>

          {/* Taxa de Matrícula */}
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Taxa de Matrícula
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                R$
              </span>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00"
                value={taxaMatricula}
                onChange={(e) => setTaxaMatricula(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Mensalidade */}
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              Mensalidade
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                R$
              </span>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00"
                value={mensalidade}
                onChange={(e) => setMensalidade(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <Separator />

          {/* Consultor */}
          <div className="grid gap-2">
            <Label htmlFor="consultor" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Consultor <span className="text-destructive">*</span>
            </Label>
            <Select 
              value={consultorId} 
              onValueChange={setConsultorId}
              disabled={!escolaId}
            >
              <SelectTrigger id="consultor">
                <SelectValue placeholder={escolaId ? "Selecione o consultor" : "Selecione uma escola primeiro"} />
              </SelectTrigger>
              <SelectContent>
                {consultores.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Nenhum consultor vinculado a esta escola
                  </div>
                ) : (
                  consultores.map((consultor) => (
                    <SelectItem key={consultor.user_id} value={consultor.user_id}>
                      {consultor.nome}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Summary */}
          {(precoFinal > 0 || parseFloat(taxaMatricula) > 0 || parseFloat(mensalidade) > 0) && (
            <>
              <Separator />
              <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                <p className="text-sm font-medium">Resumo</p>
                {precoFinal > 0 && (
                  <p className="text-sm">
                    Preço Final: <span className="font-semibold">{formatCurrency(precoFinal)}</span>
                  </p>
                )}
                <div className="flex gap-4 text-xs text-muted-foreground">
                  {parseFloat(taxaMatricula) > 0 && (
                    <span>Taxa: {formatCurrency(parseFloat(taxaMatricula))}</span>
                  )}
                  {parseFloat(mensalidade) > 0 && (
                    <span>Mensalidade: {formatCurrency(parseFloat(mensalidade))}</span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving || !canSubmit}>
            {saving ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
