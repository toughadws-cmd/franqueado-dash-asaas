import { useState, useEffect, useRef } from 'react';
import { Plus, GraduationCap, BookOpen, User, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Escola } from '@/hooks/useEscolas';
import { Livro } from '@/hooks/useLivros';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { DescontoInfo } from '@/components/matriculas/DiscountPopover';
import { formatCPF, cleanCPF, validateCPF } from '@/lib/cpfUtils';

interface Profile {
  user_id: string;
  nome: string;
}

interface QuickEnrollButtonProps {
  escolas: Escola[];
  livros: Livro[];
  onEnroll: (
    escolaId: string,
    date: Date,
    livroId: string,
    precoVenda: number,
    consultorId?: string,
    desconto?: DescontoInfo,
    taxaMatricula?: number,
    mensalidade?: number,
    nomeAluno?: string,
    cpfAluno?: string,
    dataNascimentoAluno?: string,
    nomeResponsavel?: string
  ) => Promise<{ error: any }>;
  userEscolaIds?: string[];
  showProfitInfo?: boolean;
  pendingPlaceholdersByEscola?: Map<string, number>;
}

interface QuickEnrollDraft {
  selectedEscola: string;
  selectedDate: string;
  selectedLivro: string;
  precoVenda: string;
  taxaMatricula: string;
  mensalidade: string;
  selectedConsultor: string;
  materialIncluso: boolean;
  nomeAluno: string;
  cpfAluno: string;
  dataNascimentoMask: string;
  nomeResponsavel: string;
}

const QUICK_ENROLL_DRAFT_KEY = 'quick-enroll-draft';

// Date mask helper: auto-inserts slashes for DD/MM/AAAA
function applyDateMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseMaskedDate(masked: string): Date | undefined {
  const digits = masked.replace(/\D/g, '');
  if (digits.length !== 8) return undefined;
  const day = parseInt(digits.slice(0, 2), 10);
  const month = parseInt(digits.slice(2, 4), 10);
  const year = parseInt(digits.slice(4, 8), 10);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) return undefined;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return undefined;
  return date;
}

function calcIdade(d?: Date): number | undefined {
  if (!d) return undefined;
  const hoje = new Date();
  let i = hoje.getFullYear() - d.getFullYear();
  const m = hoje.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < d.getDate())) i--;
  return i;
}

export function QuickEnrollButton({ escolas, livros, onEnroll, userEscolaIds = [], pendingPlaceholdersByEscola }: QuickEnrollButtonProps) {
  const defaultEscolaId = userEscolaIds.length === 1 ? userEscolaIds[0] : '';
  const [open, setOpen] = useState(false);
  const [selectedEscola, setSelectedEscola] = useState<string>(defaultEscolaId);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedLivro, setSelectedLivro] = useState<string>('');
  const [precoVenda, setPrecoVenda] = useState<string>('');
  const [taxaMatricula, setTaxaMatricula] = useState<string>('');
  const [mensalidade, setMensalidade] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [selectedConsultor, setSelectedConsultor] = useState<string>('');
  const [consultores, setConsultores] = useState<Profile[]>([]);
  const [materialIncluso, setMaterialIncluso] = useState(false);

  // New student fields
  const [nomeAluno, setNomeAluno] = useState('');
  const [cpfAluno, setCpfAluno] = useState('');
  const [dataNascimentoMask, setDataNascimentoMask] = useState('');
  const [cpfError, setCpfError] = useState('');
  const [nomeResponsavel, setNomeResponsavel] = useState('');
  

  // Filter escolas based on user's access
  const activeEscolas = escolas.filter(e => e.ativa && (userEscolaIds.length === 0 || userEscolaIds.includes(e.id)));
  const activeLivros = livros.filter(l => l.ativo);

  const clearDraft = () => {
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(QUICK_ENROLL_DRAFT_KEY);
  };

  const resetForm = () => {
    setSelectedEscola(defaultEscolaId);
    setSelectedDate(new Date());
    setSelectedLivro('');
    setPrecoVenda('');
    setTaxaMatricula('');
    setMensalidade('');
    setSelectedConsultor('');
    setNomeAluno('');
    setCpfAluno('');
    setDataNascimentoMask('');
    setCpfError('');
    setMaterialIncluso(false);
    setNomeResponsavel('');
  };

  const draftRestoredRef = useRef(false);

  useEffect(() => {
    if (draftRestoredRef.current) return;
    if (typeof window === 'undefined') return;
    if (escolas.length === 0 || livros.length === 0) return;

    draftRestoredRef.current = true;

    const rawDraft = window.sessionStorage.getItem(QUICK_ENROLL_DRAFT_KEY);
    if (!rawDraft) {
      setSelectedEscola(prev => prev || defaultEscolaId);
      return;
    }

    try {
      const draft = JSON.parse(rawDraft) as Partial<QuickEnrollDraft>;
      const escolasAtivas = escolas.filter(e => e.ativa && (userEscolaIds.length === 0 || userEscolaIds.includes(e.id)));
      const livrosAtivos = livros.filter(l => l.ativo);
      const restoredEscola = draft.selectedEscola && escolasAtivas.some(escola => escola.id === draft.selectedEscola)
        ? draft.selectedEscola
        : defaultEscolaId;
      const restoredLivro = draft.selectedLivro && livrosAtivos.some(livro => livro.id === draft.selectedLivro)
        ? draft.selectedLivro
        : '';
      const restoredDate = draft.selectedDate ? new Date(draft.selectedDate) : new Date();

      setSelectedEscola(restoredEscola);
      setSelectedDate(Number.isNaN(restoredDate.getTime()) ? new Date() : restoredDate);
      setSelectedLivro(restoredLivro);
      setPrecoVenda(draft.precoVenda || '');
      setTaxaMatricula(draft.taxaMatricula || '');
      setMensalidade(draft.mensalidade || '');
      setSelectedConsultor(draft.selectedConsultor || '');
      setMaterialIncluso(Boolean(draft.materialIncluso));
      setNomeAluno(draft.nomeAluno || '');
      setCpfAluno(draft.cpfAluno || '');
      setDataNascimentoMask(draft.dataNascimentoMask || '');
      setNomeResponsavel(draft.nomeResponsavel || '');
      setCpfError('');
    } catch (error) {
      console.error('Error restoring quick enroll draft:', error);
      clearDraft();
      setSelectedEscola(defaultEscolaId);
    }
  }, [defaultEscolaId, escolas, livros, userEscolaIds]);

  // Parse price values
  const precoVendaNum = materialIncluso ? 0 : (parseFloat(precoVenda.replace(',', '.')) || 0);
  const taxaMatriculaNum = parseFloat(taxaMatricula.replace(',', '.')) || null;
  const mensalidadeNum = parseFloat(mensalidade.replace(',', '.')) || null;

  const precoFinal = precoVendaNum;

  const dataNascimento = parseMaskedDate(dataNascimentoMask);
  const idade = calcIdade(dataNascimento);
  const precisaResponsavel = idade !== undefined && idade < 18;

  useEffect(() => {
    if (typeof window === 'undefined' || !open) return;

    const draft: QuickEnrollDraft = {
      selectedEscola,
      selectedDate: selectedDate.toISOString(),
      selectedLivro,
      precoVenda,
      taxaMatricula,
      mensalidade,
      selectedConsultor,
      materialIncluso,
      nomeAluno,
      cpfAluno,
      dataNascimentoMask,
      nomeResponsavel,
    };

    window.sessionStorage.setItem(QUICK_ENROLL_DRAFT_KEY, JSON.stringify(draft));
  }, [
    open,
    selectedEscola,
    selectedDate,
    selectedLivro,
    precoVenda,
    taxaMatricula,
    mensalidade,
    selectedConsultor,
    materialIncluso,
    nomeAluno,
    cpfAluno,
    dataNascimentoMask,
    nomeResponsavel,
  ]);

  // Fetch consultores linked to selected escola
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!selectedEscola) {
        setConsultores([]);
        setSelectedConsultor('');
        return;
      }

      const { data: escolaUsers } = await supabase
        .from('usuario_escolas')
        .select('user_id')
        .eq('escola_id', selectedEscola);

      if (!escolaUsers || escolaUsers.length === 0) {
        setConsultores([]);
        setSelectedConsultor('');
        return;
      }

      const userIds = escolaUsers.map(eu => eu.user_id);

      const { data } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .eq('ativo', true)
        .in('user_id', userIds)
        .order('nome');

      if (data) {
        setConsultores(data);
        if (selectedConsultor && !data.some(c => c.user_id === selectedConsultor)) {
          setSelectedConsultor('');
        }
      }
    };
    fetchConsultores();
  }, [selectedEscola]);

  // Validate CPF (format only, no duplicate check)
  const handleCpfChange = (value: string) => {
    const formatted = formatCPF(value);
    setCpfAluno(formatted);
    setCpfError('');

    const digits = cleanCPF(formatted);
    if (digits.length === 11) {
      if (!validateCPF(digits)) {
        setCpfError('CPF inválido');
      }
    }
  };

  const handleEnroll = async () => {
    if (!selectedEscola || !selectedLivro || !selectedConsultor) return;
    if (!materialIncluso && precoVendaNum <= 0) return;
    if (!nomeAluno.trim()) return;
    if (precisaResponsavel && !nomeResponsavel.trim()) return;

    const digits = cleanCPF(cpfAluno);
    if (digits.length > 0 && digits.length < 11) return;
    if (digits.length === 11 && !validateCPF(digits)) {
      setCpfError('CPF inválido');
      return;
    }

    setLoading(true);
    const dataNascStr = dataNascimento
      ? `${dataNascimento.getFullYear()}-${String(dataNascimento.getMonth() + 1).padStart(2, '0')}-${String(dataNascimento.getDate()).padStart(2, '0')}`
      : undefined;

    const { error } = await onEnroll(
      selectedEscola,
      selectedDate,
      selectedLivro,
      precoVendaNum,
      selectedConsultor,
      {
        tipo: null,
        valor: null,
        precoOriginal: precoVendaNum,
        precoFinal: precoVendaNum,
      },
      taxaMatriculaNum || undefined,
      mensalidadeNum || undefined,
      nomeAluno.trim(),
      digits || undefined,
      dataNascStr,
      nomeResponsavel.trim() || undefined
    );
    setLoading(false);

    if (!error) {
      clearDraft();
      resetForm();
      setOpen(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const cpfDigits = cleanCPF(cpfAluno);
  const cpfValid = cpfDigits.length === 0 || (cpfDigits.length === 11 && !cpfError);
  const canSubmit = selectedEscola && selectedLivro && (materialIncluso || precoVendaNum > 0) && selectedConsultor && nomeAluno.trim() && cpfValid && (!precisaResponsavel || nomeResponsavel.trim());

  // Build missing fields list for feedback
  const missingFields: string[] = [];
  if (!nomeAluno.trim()) missingFields.push('Nome do Aluno');
  if (!selectedEscola) missingFields.push('Escola');
  if (!selectedLivro) missingFields.push('Livro');
  if (!selectedConsultor) missingFields.push('Consultor');
  if (!materialIncluso && precoVendaNum <= 0) missingFields.push('Preço de Venda');
  if (cpfDigits.length > 0 && cpfDigits.length < 11) missingFields.push('CPF (incompleto)');
  if (cpfError) missingFields.push('CPF (inválido)');
  if (precisaResponsavel && !nomeResponsavel.trim()) missingFields.push('Nome do Responsável');

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <motion.div
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          className="cta-enroll-attention rounded-xl"
        >
          <Button
            size="lg"
            className="cta-enroll gap-2 rounded-xl px-6 font-semibold tracking-[0.01em] transition-all duration-300 hover:brightness-110 hover:shadow-2xl"
          >
            <Plus className="h-5 w-5" />
            Lançar Matrícula
          </Button>
        </motion.div>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <motion.div
              initial={{ rotate: -10 }}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 200 }}
            >
              <GraduationCap className="h-5 w-5 text-primary" />
            </motion.div>
            Nova Matrícula
          </DialogTitle>
          <DialogDescription>
            Preencha os dados para registrar uma nova matrícula.
          </DialogDescription>
        </DialogHeader>

        <motion.div
          className="grid gap-4 py-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Pending placeholder banner */}
          {selectedEscola && pendingPlaceholdersByEscola && (pendingPlaceholdersByEscola.get(selectedEscola) || 0) > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-orange-300 bg-orange-50 dark:border-orange-700 dark:bg-orange-950/30">
              <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />
              <p className="text-xs">
                Esta escola tem <strong>{pendingPlaceholdersByEscola.get(selectedEscola)}</strong> matrícula{(pendingPlaceholdersByEscola.get(selectedEscola) || 0) > 1 ? 's' : ''} pendente{(pendingPlaceholdersByEscola.get(selectedEscola) || 0) > 1 ? 's' : ''} de preenchimento. Os dados serão vinculados ao placeholder existente.
              </p>
            </div>
          )}
          {/* Dados do Aluno */}
          <div className="space-y-3">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Dados do Aluno
            </Label>

            <div className="space-y-2">
              <Label>Nome do Aluno <span className="text-destructive">*</span></Label>
              <Input
                value={nomeAluno}
                onChange={(e) => setNomeAluno(e.target.value)}
                placeholder="Nome completo do aluno"
                maxLength={200}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>CPF</Label>
                <Input
                  value={cpfAluno}
                  onChange={(e) => handleCpfChange(e.target.value)}
                  placeholder="000.000.000-00"
                  maxLength={14}
                  className={cpfError ? 'border-destructive' : ''}
                />
                {cpfError && <p className="text-xs text-destructive">{cpfError}</p>}
                
              </div>

              <div className="space-y-2">
                <Label>Data de Nascimento</Label>
                <Input
                  value={dataNascimentoMask}
                  onChange={(e) => setDataNascimentoMask(applyDateMask(e.target.value))}
                  placeholder="DD/MM/AAAA"
                  maxLength={10}
                  inputMode="numeric"
                />
              </div>
            </div>

            {(precisaResponsavel || nomeResponsavel) && (
              <div className="space-y-2">
                <Label>
                  Nome do Responsável {precisaResponsavel && <span className="text-destructive">*</span>}
                </Label>
                <Input
                  value={nomeResponsavel}
                  onChange={(e) => setNomeResponsavel(e.target.value)}
                  placeholder="Nome completo do responsável"
                  maxLength={200}
                />
                {precisaResponsavel && (
                  <p className="text-xs text-muted-foreground">
                    Obrigatório para alunos menores de 18 anos.
                  </p>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Escola */}
          <div className="space-y-2">
            <Label>Escola</Label>
            <Select value={selectedEscola} onValueChange={setSelectedEscola}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma escola" />
              </SelectTrigger>
              <SelectContent>
                {activeEscolas.map((escola) => (
                  <SelectItem key={escola.id} value={escola.id}>
                    {escola.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Data */}
          <div className="space-y-2">
            <Label>Data da Matrícula</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !selectedDate && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? (
                    format(selectedDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                  ) : (
                    <span>Selecione uma data</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => date && setSelectedDate(date)}
                  locale={ptBR}
                  initialFocus
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Livro */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Livro
            </Label>
            <Select value={selectedLivro} onValueChange={setSelectedLivro}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um livro" />
              </SelectTrigger>
              <SelectContent>
                {activeLivros.map((livro) => (
                  <SelectItem key={livro.id} value={livro.id}>
                    {livro.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Preço de Venda do Material */}
          <div className="space-y-2">
            <Label>Preço de Venda do Material</Label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">R$</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={materialIncluso ? '' : precoVenda}
                  onChange={(e) => setPrecoVenda(e.target.value)}
                  placeholder="Exemplo: R$350,00"
                  className="pl-10 text-right font-mono"
                  disabled={!selectedLivro || materialIncluso}
                />
              </div>
              <Button
                type="button"
                variant={materialIncluso ? 'default' : 'outline'}
                size="sm"
                className="whitespace-nowrap"
                onClick={() => {
                  setMaterialIncluso(!materialIncluso);
                  if (!materialIncluso) {
                    setPrecoVenda('');
                  }
                }}
                disabled={!selectedLivro}
              >
                Material incluso
              </Button>
            </div>
          </div>

          <Separator />

          {/* Valores Opcionais */}
          <div className="space-y-3">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Valores Opcionais
            </Label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-sm">Taxa de Matrícula</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={taxaMatricula}
                    onChange={(e) => setTaxaMatricula(e.target.value)}
                    placeholder="0,00"
                    className="pl-10 text-right font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Mensalidade</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={mensalidade}
                    onChange={(e) => setMensalidade(e.target.value)}
                    placeholder="0,00"
                    className="pl-10 text-right font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Consultor */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Consultor <span className="text-destructive">*</span>
            </Label>
            <Select
              value={selectedConsultor}
              onValueChange={setSelectedConsultor}
              disabled={!selectedEscola}
            >
              <SelectTrigger>
                <SelectValue placeholder={selectedEscola ? "Selecione um consultor" : "Selecione uma escola primeiro"} />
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

          {/* Resumo */}
          {canSubmit && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="rounded-lg bg-primary/10 border border-primary/20 p-3 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Preço Final:</span>
                <span className="text-lg font-bold text-primary">
                  {materialIncluso ? 'Material incluso' : formatCurrency(precoFinal)}
                </span>
              </div>
              {(taxaMatriculaNum || mensalidadeNum) && (
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  {taxaMatriculaNum && <span>Taxa: {formatCurrency(taxaMatriculaNum)}</span>}
                  {mensalidadeNum && <span>Mensalidade: {formatCurrency(mensalidadeNum)}</span>}
                </div>
              )}
            </motion.div>
          )}
        </motion.div>

        <DialogFooter className="flex-col gap-2">
          {!canSubmit && missingFields.length > 0 && (
            <p className="text-xs text-muted-foreground w-full text-center">
              Falta: {missingFields.join(', ')}
            </p>
          )}
          <div className="flex gap-2 justify-end w-full">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Button
                onClick={handleEnroll}
                disabled={!canSubmit || loading}
              >
                {loading ? 'Lançando...' : 'Lançar Matrícula'}
              </Button>
            </motion.div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
