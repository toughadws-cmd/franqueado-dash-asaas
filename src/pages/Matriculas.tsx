import { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConquistas } from '@/hooks/useConquistas';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { AchievementBanner } from '@/components/conquistas/AchievementBanner';
import { ScratchCard } from '@/components/conquistas/ScratchCard';
import { GraduationCap, Search, Filter, Trash2, BookOpen, Pencil, Tag, CalendarIcon, Upload, AlertTriangle } from 'lucide-react';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';
import { format, startOfWeek, startOfMonth, startOfYear, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { QuickEnrollButton } from '@/components/dashboard/QuickEnrollButton';
import { BulkEnrollButton } from '@/components/matriculas/BulkEnrollButton';
import { EditMatriculaDialog } from '@/components/matriculas/EditMatriculaDialog';
import { formatarDesconto } from '@/components/matriculas/DiscountPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useMatriculas, Matricula } from '@/hooks/useMatriculas';
import { useEscolas } from '@/hooks/useEscolas';
import { useLivros } from '@/hooks/useLivros';
import { formatCPF } from '@/lib/cpfUtils';
import { supabase } from '@/integrations/supabase/client';

interface Profile {
  user_id: string;
  nome: string;
}

const parseDateString = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export default function Matriculas() {
  const navigate = useNavigate();
  const { user, loading, isAdmin, isConsultor, isFranqueado, escolaIds } = useAuth();
  const { hasPermissao } = useEscolaModulos();
  const showProfitInfo = isAdmin || hasPermissao('info_confidencial');
  const [filterEscola, setFilterEscola] = useState<string>('all');
  const [filterLivro, setFilterLivro] = useState<string>('all');
  const [filterPeriod, setFilterPeriod] = useState<string>('all');
  const [filterConsultor, setFilterConsultor] = useState<string>('all');
  const [consultores, setConsultores] = useState<Profile[]>([]);
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>();
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>();
  const [searchTerm, setSearchTerm] = useState('');
  const [editingMatricula, setEditingMatricula] = useState<Matricula | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [placeholderDialogOpen, setPlaceholderDialogOpen] = useState(false);
  const [placeholderEscola, setPlaceholderEscola] = useState('');
  const [placeholderQtd, setPlaceholderQtd] = useState('');
  const [placeholderLoading, setPlaceholderLoading] = useState(false);

  const { matriculas, registrarMatriculaIndividual, registrarMatriculasEmMassa, deleteMatricula, updateMatricula, registrarPlaceholders, preencherPlaceholder } = useMatriculas(
    isAdmin ? undefined : escolaIds.length === 1 ? escolaIds[0] : undefined,
    isAdmin ? undefined : escolaIds.length > 1 ? escolaIds : undefined
  );
  const { escolas } = useEscolas();

  // Filter escolas to only show franqueado's linked schools
  const escolasVisiveis = useMemo(() => {
    if (isAdmin) return escolas;
    if (isFranqueado || escolaIds.length > 0) return escolas.filter(e => escolaIds.includes(e.id));
    return escolas;
  }, [escolas, escolaIds, isAdmin, isFranqueado]);
  const { livros } = useLivros();
  const {
    showAchievement, showScratchCard, currentPrize, currentEscolaNome,
    checkAndTriggerAchievement, onAchievementClose, onScratchCardClose,
  } = useConquistas();

  // Count pending placeholders for user's escolas
  const pendingPlaceholders = useMemo(() => {
    return matriculas.filter(m => m.is_placeholder);
  }, [matriculas]);

  const pendingPlaceholdersByEscola = useMemo(() => {
    const map = new Map<string, number>();
    pendingPlaceholders.forEach(m => {
      map.set(m.escola_id, (map.get(m.escola_id) || 0) + 1);
    });
    return map;
  }, [pendingPlaceholders]);

  const handlePlaceholderSubmit = async () => {
    if (!placeholderEscola || !placeholderQtd) return;
    setPlaceholderLoading(true);
    const result = await registrarPlaceholders(placeholderEscola, parseInt(placeholderQtd));
    setPlaceholderLoading(false);
    if (!result.error) {
      setPlaceholderDialogOpen(false);
      setPlaceholderEscola('');
      setPlaceholderQtd('');
    }
  };

  const handleEnrollWithAchievement = useCallback(async (
    escolaId: string, date: Date, livroId: string, precoVenda: number,
    consultorId?: string, desconto?: any, taxaMatricula?: number, mensalidade?: number,
    nomeAluno?: string, cpfAluno?: string, dataNascimentoAluno?: string,
    nomeResponsavel?: string
  ) => {
    // Check if there are pending placeholders for this escola
    const pendingForEscola = matriculas.filter(m => m.is_placeholder && m.escola_id === escolaId);
    if (pendingForEscola.length > 0) {
      const placeholder = pendingForEscola[0];
      const result = await preencherPlaceholder(placeholder.id, {
        livro_id: livroId,
        consultor_id: consultorId || '',
        preco_original: precoVenda,
        preco_final: desconto?.precoFinal ?? precoVenda,
        desconto_tipo: desconto?.tipo || null,
        desconto_valor: desconto?.valor || null,
        taxa_matricula: taxaMatricula || null,
        mensalidade: mensalidade || null,
        nome_aluno: nomeAluno || null,
        cpf_aluno: cpfAluno || null,
        data_nascimento_aluno: dataNascimentoAluno || null,
        nome_responsavel: nomeResponsavel || null,
        data_matricula: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      } as any);
      if (!result.error) {
        const escola = escolasVisiveis.find(e => e.id === escolaId);
        await checkAndTriggerAchievement(escolaId, escola?.nome || '');
      }
      return result;
    }

    const result = await registrarMatriculaIndividual(
      escolaId, date, livroId, precoVenda, consultorId, desconto,
      taxaMatricula, mensalidade, nomeAluno, cpfAluno, dataNascimentoAluno, nomeResponsavel
    );
    if (!result.error) {
      const escola = escolasVisiveis.find(e => e.id === escolaId);
      await checkAndTriggerAchievement(escolaId, escola?.nome || '');
    }
    return result;
  }, [registrarMatriculaIndividual, escolasVisiveis, checkAndTriggerAchievement]);

  useEffect(() => {
    if (!loading && !user) navigate('/auth');
  }, [user, loading, navigate]);

  // Fetch consultores for the filter
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!isAdmin && !isFranqueado) return;
      const targetEscolaId = filterEscola !== 'all' ? filterEscola : null;
      let userIds: string[] = [];

      if (targetEscolaId) {
        const { data } = await supabase.from('usuario_escolas').select('user_id').eq('escola_id', targetEscolaId);
        userIds = data?.map(d => d.user_id) || [];
      } else if (escolaIds.length > 0 && !isAdmin) {
        const { data } = await supabase.from('usuario_escolas').select('user_id').in('escola_id', escolaIds);
        userIds = data?.map(d => d.user_id) || [];
      }

      if (userIds.length > 0) {
        const { data } = await supabase.from('profiles').select('user_id, nome').eq('ativo', true).in('user_id', userIds).order('nome');
        setConsultores(data || []);
      } else if (isAdmin && !targetEscolaId) {
        const { data } = await supabase.from('profiles').select('user_id, nome').eq('ativo', true).order('nome');
        setConsultores(data || []);
      } else {
        setConsultores([]);
      }
    };
    fetchConsultores();
  }, [filterEscola, isAdmin, isFranqueado, escolaIds]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getPeriodCutoff = (): string | null => {
    const now = new Date();
    switch (filterPeriod) {
      case 'today': return format(now, 'yyyy-MM-dd');
      case 'week': return format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      case 'month': return format(startOfMonth(now), 'yyyy-MM-dd');
      case 'year': return format(startOfYear(now), 'yyyy-MM-dd');
      default: return null;
    }
  };

  const filteredMatriculas = matriculas.filter((m) => {
    if (filterEscola !== 'all' && m.escola_id !== filterEscola) return false;
    if (filterConsultor !== 'all' && m.consultor_id !== filterConsultor) return false;
    if (filterLivro !== 'all') {
      if (filterLivro === 'none' && m.livro_id !== null) return false;
      if (filterLivro !== 'none' && m.livro_id !== filterLivro) return false;
    }

    // Period filter
    if (filterPeriod === 'custom') {
      if (customDateFrom) {
        const from = format(customDateFrom, 'yyyy-MM-dd');
        if (m.data_matricula < from) return false;
      }
      if (customDateTo) {
        const to = format(customDateTo, 'yyyy-MM-dd');
        if (m.data_matricula > to) return false;
      }
    } else {
      const cutoff = getPeriodCutoff();
      if (cutoff && m.data_matricula < cutoff) return false;
    }

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      return (
        m.escola_nome?.toLowerCase().includes(search) ||
        m.registrador_nome?.toLowerCase().includes(search) ||
        m.livro_nome?.toLowerCase().includes(search) ||
        m.nome_aluno?.toLowerCase().includes(search) ||
        m.cpf_aluno?.includes(search)
      );
    }
    return true;
  });

  const handleEditClick = (matricula: Matricula) => {
    setEditingMatricula(matricula);
    setEditDialogOpen(true);
  };

  const handleEditSave = async (id: string, updates: any) => {
    const mat = matriculas.find(m => m.id === id);
    if (mat?.is_placeholder) {
      // For placeholders, use preencherPlaceholder to mark as real
      return preencherPlaceholder(id, {
        livro_id: updates.livro_id ?? mat.livro_id ?? '',
        consultor_id: updates.consultor_id ?? mat.consultor_id ?? '',
        nome_aluno: updates.nome_aluno ?? mat.nome_aluno ?? '',
        cpf_aluno: updates.cpf_aluno ?? mat.cpf_aluno ?? '',
        data_nascimento_aluno: updates.data_nascimento_aluno ?? mat.data_nascimento_aluno ?? '',
        data_matricula: updates.data_matricula ?? mat.data_matricula,
        preco_original: updates.preco_original ?? mat.preco_original ?? null,
        preco_final: updates.preco_final ?? mat.preco_final ?? null,
        desconto_tipo: updates.desconto_tipo ?? mat.desconto_tipo ?? null,
        desconto_valor: updates.desconto_valor ?? mat.desconto_valor ?? null,
        taxa_matricula: updates.taxa_matricula ?? mat.taxa_matricula ?? null,
        mensalidade: updates.mensalidade ?? mat.mensalidade ?? null,
      });
    }
    return updateMatricula(id, updates);
  };

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        <AchievementBanner isVisible={showAchievement} onClose={onAchievementClose} escolaNome={currentEscolaNome} />
        <ScratchCard isVisible={showScratchCard} onClose={onScratchCardClose} prize={currentPrize} />

        <EditMatriculaDialog
          matricula={editingMatricula}
          escolas={escolasVisiveis}
          livros={livros}
          userEscolaIds={escolaIds}
          isAdmin={isAdmin}
          showProfitInfo={showProfitInfo}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onSave={handleEditSave}
        />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
              <GraduationCap className="h-8 w-8 text-primary" />
              Matrículas
            </h1>
            <p className="text-muted-foreground">Gerencie todas as matrículas registradas</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {isAdmin && (
              <>
                <Dialog open={placeholderDialogOpen} onOpenChange={setPlaceholderDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="lg" className="gap-2">
                      <Upload className="h-5 w-5" />
                      Lançar Placeholders
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                      <DialogTitle>Lançar Matrículas Placeholder</DialogTitle>
                      <DialogDescription>
                        Registre matrículas sem dados detalhados. A escola deverá preencher os dados posteriormente.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="space-y-2">
                        <Label>Escola <span className="text-destructive">*</span></Label>
                        <Select value={placeholderEscola} onValueChange={setPlaceholderEscola}>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione uma escola" />
                          </SelectTrigger>
                          <SelectContent>
                            {escolasVisiveis.filter(e => e.ativa).map((escola) => (
                              <SelectItem key={escola.id} value={escola.id}>{escola.nome}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Quantidade <span className="text-destructive">*</span></Label>
                        <Input
                          type="number"
                          min="1"
                          max="100"
                          value={placeholderQtd}
                          onChange={(e) => setPlaceholderQtd(e.target.value)}
                          placeholder="Ex: 5"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setPlaceholderDialogOpen(false)}>Cancelar</Button>
                      <Button
                        onClick={handlePlaceholderSubmit}
                        disabled={!placeholderEscola || !placeholderQtd || parseInt(placeholderQtd) < 1 || placeholderLoading}
                      >
                        {placeholderLoading ? 'Registrando...' : 'Confirmar'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <BulkEnrollButton escolas={escolasVisiveis} livros={livros} onEnroll={registrarMatriculasEmMassa} />
              </>
            )}
            <QuickEnrollButton
              escolas={escolasVisiveis} livros={livros} onEnroll={handleEnrollWithAchievement}
              userEscolaIds={escolaIds} showProfitInfo={showProfitInfo}
              pendingPlaceholdersByEscola={pendingPlaceholdersByEscola}
            />
          </div>
        </div>

        {/* Banner for pending placeholders */}
        {!isAdmin && pendingPlaceholders.length > 0 && (
          <Card className="border-warning/50 bg-warning/10">
            <CardContent className="p-4 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
              <div>
                <p className="font-medium text-sm">
                  Você tem {pendingPlaceholders.length} matrícula{pendingPlaceholders.length > 1 ? 's' : ''} pendente{pendingPlaceholders.length > 1 ? 's' : ''} de preenchimento
                </p>
                <p className="text-xs text-muted-foreground">
                  Ao lançar uma nova matrícula, os dados serão vinculados às matrículas pendentes antes de criar novos registros.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="h-5 w-5" /> Filtros
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 sm:flex-row flex-wrap">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por aluno, escola, livro..."
                  className="pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={filterPeriod} onValueChange={setFilterPeriod}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Período" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo período</SelectItem>
                  <SelectItem value="today">Hoje</SelectItem>
                  <SelectItem value="week">Esta semana</SelectItem>
                  <SelectItem value="month">Este mês</SelectItem>
                  <SelectItem value="year">Este ano</SelectItem>
                  <SelectItem value="custom">Personalizado</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterLivro} onValueChange={setFilterLivro}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="Todos os livros" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os livros</SelectItem>
                  <SelectItem value="none">Material incluso</SelectItem>
                  {livros.map((livro) => (
                    <SelectItem key={livro.id} value={livro.id}>{livro.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* Liquid Glass CTA for franqueados with multiple schools */}
              {isFranqueado && escolasVisiveis.length > 1 && (
                <EscolaSelectorCTA
                  escolas={escolasVisiveis}
                  selectedId={filterEscola}
                  onSelect={(id) => { setFilterEscola(id); setFilterConsultor('all'); }}
                  className="w-full sm:w-auto"
                />
              )}
              {/* Standard dropdown for admins */}
              {isAdmin && (
                <Select value={filterEscola} onValueChange={(v) => { setFilterEscola(v); setFilterConsultor('all'); }}>
                  <SelectTrigger className="w-full sm:w-[200px]">
                    <SelectValue placeholder="Todas as escolas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as escolas</SelectItem>
                    {escolasVisiveis.map((escola) => (
                      <SelectItem key={escola.id} value={escola.id}>{escola.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {(isAdmin || isFranqueado) && (
                <Select value={filterConsultor} onValueChange={setFilterConsultor}>
                  <SelectTrigger className="w-full sm:w-[200px]">
                    <SelectValue placeholder="Todos os consultores" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os consultores</SelectItem>
                    {consultores.map((c) => (
                      <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            {filterPeriod === 'custom' && (
              <div className="flex gap-3 mt-3 flex-wrap">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-[180px] justify-start text-left font-normal", !customDateFrom && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customDateFrom ? format(customDateFrom, "dd/MM/yyyy") : "Data início"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={customDateFrom} onSelect={setCustomDateFrom} locale={ptBR} className="pointer-events-auto" />
                  </PopoverContent>
                </Popover>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-[180px] justify-start text-left font-normal", !customDateTo && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customDateTo ? format(customDateTo, "dd/MM/yyyy") : "Data fim"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={customDateTo} onSelect={setCustomDateTo} locale={ptBR} className="pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Aluno</TableHead>
                  <TableHead>Escola</TableHead>
                  <TableHead>Livro</TableHead>
                  <TableHead>Consultor</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="w-[80px]">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMatriculas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <GraduationCap className="h-12 w-12 opacity-50" />
                        <p>Nenhuma matrícula encontrada</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMatriculas.map((matricula) => {
                    const hasDiscount = matricula.desconto_tipo && matricula.desconto_valor !== null;

                    return (
                      <TableRow key={matricula.id} className={matricula.is_placeholder ? 'bg-muted/40' : ''}>
                        <TableCell>
                          {matricula.is_placeholder ? (
                            <Badge variant="outline" className="border-orange-400 text-orange-600 dark:text-orange-400 text-xs">
                              Pendente
                            </Badge>
                          ) : (
                            <div>
                              <p className="font-medium text-sm">
                                {(isAdmin || escolaIds.includes(matricula.escola_id)) ? (matricula.nome_aluno || '—') : '***'}
                              </p>
                              {matricula.cpf_aluno && (
                                <p className="text-xs text-muted-foreground">
                                  {(isAdmin || escolaIds.includes(matricula.escola_id)) ? formatCPF(matricula.cpf_aluno) : '***'}
                                </p>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="gradient-primary text-white text-xs">
                            {matricula.escola_nome || 'N/A'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {matricula.livro_nome ? (
                              <>
                                <BookOpen className="h-3 w-3" />
                                <span className="text-sm">{matricula.livro_nome}</span>
                              </>
                            ) : (
                              <span className="text-muted-foreground text-sm">Material incluso</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {matricula.consultor_nome || <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          {matricula.preco_final !== null ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="font-medium text-sm">
                                    R$ {matricula.preco_final.toFixed(2).replace('.', ',')}
                                  </span>
                                </TooltipTrigger>
                                {hasDiscount && matricula.preco_original !== null && (
                                  <TooltipContent>
                                    <div className="text-xs">
                                      <p>Original: R$ {matricula.preco_original.toFixed(2).replace('.', ',')}</p>
                                      <p>Final: R$ {matricula.preco_final.toFixed(2).replace('.', ',')}</p>
                                    </div>
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(parseDateString(matricula.data_matricula), "dd/MM/yyyy")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {(isAdmin || escolaIds.includes(matricula.escola_id)) && (
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEditClick(matricula)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {isAdmin && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Excluir matrícula?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Esta ação não pode ser desfeita.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteMatricula(matricula.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Excluir
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </MatricloudLayout>
  );
}
