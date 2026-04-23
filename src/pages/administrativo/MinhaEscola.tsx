import { useState, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAlunos } from '@/hooks/useAlunos';
import { useReceitas } from '@/hooks/useReceitas';
import { useDespesas } from '@/hooks/useDespesas';
import { useEstoqueLivros } from '@/hooks/useEstoqueLivros';
import { useTurmas } from '@/hooks/useTurmas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useMatriculas } from '@/hooks/useMatriculas';
import { usePlanosPrecos } from '@/hooks/usePlanosPrecos';
import { useContratos } from '@/hooks/useContratos';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { LancarRecebimentoDialog } from '@/components/financeiro/LancarRecebimentoDialog';
import { AlterarVencimentoDialog } from '@/components/financeiro/AlterarVencimentoDialog';
import { supabase } from '@/integrations/supabase/client';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { motion } from 'framer-motion';
import { Users, Lock, XCircle, DollarSign, TrendingUp, TrendingDown, BookOpen, Package, Minus, Plus, UserPlus, Clock, ChevronRight, Edit, Trash2, FileText, Check, Upload, X, Gift, Banknote, CalendarClock, Percent } from 'lucide-react';
import { ConfigJurosDialog } from '@/components/financeiro/ConfigJurosDialog';
import { toast } from 'sonner';
import { format, addMonths, differenceInYears } from 'date-fns';
import { useEscolas } from '@/hooks/useEscolas';
import { generateContratoPdf } from '@/lib/contratoPdfExport';

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

export default function MinhaEscola() {
  const now = new Date();
  const [selectedMes, setSelectedMes] = useState(now.getMonth() + 1);
  const [selectedAno, setSelectedAno] = useState(now.getFullYear());
  const [activeCard, setActiveCard] = useState<string | null>(null);
  const [novoAlunoOpen, setNovoAlunoOpen] = useState(false);
  const [novoAlunoTab, setNovoAlunoTab] = useState<string | null>(null);
  const [assignTurmaOpen, setAssignTurmaOpen] = useState<string | null>(null);
  const [selectedAluno, setSelectedAluno] = useState<any>(null);
  const [editContratoOpen, setEditContratoOpen] = useState(false);
  const [deleteContratoId, setDeleteContratoId] = useState<string | null>(null);
  const [contratoGerado, setContratoGerado] = useState(false);
  const [documentFiles, setDocumentFiles] = useState<File[]>([]);
  const [novoAlunoSubStep, setNovoAlunoSubStep] = useState<null | 'matricloud_choice' | 'matricloud_select' | 'form'>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showLancarRecebimento, setShowLancarRecebimento] = useState(false);
  const [showAlterarVencimento, setShowAlterarVencimento] = useState(false);
  const [showConfigJuros, setShowConfigJuros] = useState(false);

  const { alunos, fetchAlunos, createAluno, updateAluno } = useAlunos();
  const { receitas, createReceita, deleteReceita, registrarRecebimento, updateReceita } = useReceitas();
  const { despesas } = useDespesas();
  const { estoque, upsertEstoque } = useEstoqueLivros();
  const { turmas, professores } = useTurmas();
  const { cursos, livros } = usePedCursos();
  const { planos, planosGerais, createPlano } = usePlanosPrecos();
  const { contratos, templates, createContrato, updateContrato, deleteContrato } = useContratos();
  const { escolaIds, isAdmin, isFranqueado, isAdm } = useAuth();
  const { hasPermissao } = useEscolaModulos();
  const { matriculas } = useMatriculas(undefined, escolaIds || []);
  const { escolas } = useEscolas();
  const isAdmOnly = isAdm && !isAdmin && !isFranqueado;
  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);
  const escolaNome = useMemo(() => escolas.find(e => escolaIds?.includes(e.id))?.nome || '', [escolas, escolaIds]);
  const qc = useQueryClient();

  const { data: entregasLivro = [] } = useQuery({
    queryKey: ['entregas_livro', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return [];
      const { data, error } = await supabase
        .from('entregas_livro')
        .select('*')
        .in('escola_id', escolaIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!escolaIds?.length,
  });
  // Only show entregas whose material receita is paid
  const entregasPendentes = useMemo(() => {
    return entregasLivro.filter((e: any) => {
      if (e.entregue) return false;
      // Check if there's a paid material receita for this aluno
      const materialPago = receitas.some((r: any) => 
        r.aluno_id === e.aluno_id && r.tipo === 'material' && (r.pago || Number(r.valor_pago || 0) >= Number(r.valor))
      );
      return materialPago;
    });
  }, [entregasLivro, receitas]);

  const [entregaConfirmOpen, setEntregaConfirmOpen] = useState(false);
  const [entregaConfirmItem, setEntregaConfirmItem] = useState<any>(null);
  const [entregaConfirmDate, setEntregaConfirmDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [entregaConfirmLivro, setEntregaConfirmLivro] = useState('');

  const isMaiorDeIdade = (dataNasc: string) => {
    if (!dataNasc) return false;
    return differenceInYears(new Date(), new Date(dataNasc)) >= 18;
  };

  const [form, setForm] = useState({
    nome: '', cpf: '', data_nascimento: '', rg: '', genero: '',
    responsavel_nome: '', responsavel_cpf: '', responsavel_telefone: '',
    turma_id: '', plano_id: '', taxa_matricula: '',
    disponibilidade_dias: '', matricula_id: '', step_atual: '',
    data_inicio: format(new Date(), 'yyyy-MM-dd'),
    data_primeira_mensalidade: format(new Date(), 'yyyy-MM-dd'),
    cep: '', endereco: '', nacionalidade: '', telefone: '', profissao: '', estado_civil: '', email: '',
    parcelas_material: '1',
    // Novo plano inline
    novo_tipo: 'mensalidade_material' as 'mensalidade_material' | 'all_inclusive',
    novo_valor_original: '', novo_valor_bolsa: '', novo_valor_material: '',
    novo_parcelas_material: '1', novo_parcelas: '24', novo_dia_vencimento: '',
    novo_valor_parcela_unica: '',
  });

  const [editForm, setEditForm] = useState({
    plano_id: '', valor_mensalidade: '', valor_material: '', taxa_matricula: '',
    quantidade_parcelas: '', data_inicio: '', data_fim: '', status: '',
  });

  const resetForm = () => {
    setForm({
      nome: '', cpf: '', data_nascimento: '', rg: '', genero: '',
      responsavel_nome: '', responsavel_cpf: '', responsavel_telefone: '',
      turma_id: '', plano_id: '', taxa_matricula: '',
      disponibilidade_dias: '', matricula_id: '', step_atual: '',
      data_inicio: format(new Date(), 'yyyy-MM-dd'),
      data_primeira_mensalidade: format(new Date(), 'yyyy-MM-dd'),
      cep: '', endereco: '', nacionalidade: '', telefone: '', profissao: '', estado_civil: '', email: '',
      parcelas_material: '1',
      novo_tipo: 'mensalidade_material', novo_valor_original: '', novo_valor_bolsa: '',
      novo_valor_material: '', novo_parcelas_material: '1', novo_parcelas: '24',
      novo_dia_vencimento: '', novo_valor_parcela_unica: '',
    });
    setContratoGerado(false);
    setDocumentFiles([]);
  };

  const filteredAlunosAdmin = useMemo(() => filterByEscola(alunos), [alunos, filterByEscola]);
  const filteredReceitasAdmin = useMemo(() => filterByEscola(receitas as any[]), [receitas, filterByEscola]);
  const filteredDespesasAdmin = useMemo(() => filterByEscola(despesas as any[]), [despesas, filterByEscola]);
  const filteredContratosAdmin = useMemo(() => filterByEscola(contratos as any[]), [contratos, filterByEscola]);

  const alunosAtivos = useMemo(() => filteredAlunosAdmin.filter(a => a.status === 'ativo'), [filteredAlunosAdmin]);
  const alunosTrancados = useMemo(() => filteredAlunosAdmin.filter(a => a.status === 'trancado'), [filteredAlunosAdmin]);
  const alunosAguardando = useMemo(() => filteredAlunosAdmin.filter(a => a.aguardando_turma), [filteredAlunosAdmin]);
  const canceladosMes = useMemo(() =>
    filteredAlunosAdmin.filter(a => a.status === 'cancelado' && a.data_cancelamento &&
      new Date(a.data_cancelamento).getMonth() + 1 === selectedMes &&
      new Date(a.data_cancelamento).getFullYear() === selectedAno
    ), [filteredAlunosAdmin, selectedMes, selectedAno]);

  const receitasMes = useMemo(() =>
    (filteredReceitasAdmin as any[]).filter(r => r.mes_referencia === selectedMes && r.ano_referencia === selectedAno),
    [filteredReceitasAdmin, selectedMes, selectedAno]);
  const receitaTotal = useMemo(() => receitasMes.reduce((s: number, r: any) => s + Number(r.valor), 0), [receitasMes]);
  const receitaRecebida = useMemo(() => receitasMes.filter((r: any) => r.pago).reduce((s: number, r: any) => s + Number(r.valor), 0), [receitasMes]);

  const despesasMes = useMemo(() =>
    (filteredDespesasAdmin as any[]).filter(d => d.mes_referencia === selectedMes && d.ano_referencia === selectedAno),
    [filteredDespesasAdmin, selectedMes, selectedAno]);
  const despesaTotal = useMemo(() => despesasMes.reduce((s: number, d: any) => s + Number(d.valor), 0), [despesasMes]);
  const lucroReal = receitaRecebida - despesasMes.filter((d: any) => d.pago).reduce((s: number, d: any) => s + Number(d.valor), 0);

  const turmasFinalizando = useMemo(() =>
    turmas.filter(t => t.status === 'aberta' && t.livro_id).filter(t => {
      const livro = livros.find(l => l.id === t.livro_id);
      return livro && livro.total_aulas > 0 && t.aula_atual >= livro.total_aulas - 5;
    }),
    [turmas, livros]);

  const matriculasMes = useMemo(() => {
    const mesStr = `${selectedAno}-${String(selectedMes).padStart(2, '0')}`;
    return matriculas.filter(m => m.data_matricula?.startsWith(mesStr));
  }, [matriculas, selectedMes, selectedAno]);

  const selectedPlano = useMemo(() => planosGerais.find(p => p.id === form.plano_id), [planosGerais, form.plano_id]);

  const handleCepChange = async (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    const masked = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setForm(f => ({ ...f, cep: masked }));
    if (digits.length === 8) {
      setCepLoading(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data = await res.json();
        if (!data.erro) {
          setForm(f => ({ ...f, endereco: `${data.logradouro}, ${data.bairro}, ${data.localidade} - ${data.uf}` }));
        }
      } catch { /* ignore */ }
      setCepLoading(false);
    }
  };

  const matriculasNaoVinculadas = useMemo(() => {
    const alunoMatriculaIds = new Set(alunos.map(a => a.matricula_origem).filter(Boolean));
    return matriculasMes.filter(m => !alunoMatriculaIds.has(m.id));
  }, [matriculasMes, alunos]);

  const totalMensalidades = useMemo(() => {
    return (filteredContratosAdmin as any[])
      .filter((c: any) => c.status === 'ativo')
      .reduce((s: number, c: any) => s + Number(c.valor_mensalidade || 0), 0);
  }, [filteredContratosAdmin]);

  const ticketMedio = useMemo(() => {
    if (alunosAtivos.length === 0) return 0;
    return totalMensalidades / alunosAtivos.length;
  }, [totalMensalidades, alunosAtivos]);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const allCards = [
    { key: 'ativos', label: 'Alunos Ativos', value: alunosAtivos.length, sub: alunosAguardando.length > 0 ? `${alunosAguardando.length} aguardando turma` : undefined, icon: Users, color: 'text-emerald-500', sensitive: false },
    { key: 'trancados', label: 'Trancados', value: alunosTrancados.length, icon: Lock, color: 'text-amber-500', sensitive: false },
    { key: 'cancelados', label: 'Cancelamentos no Mês', value: canceladosMes.length, icon: XCircle, color: 'text-red-500', sensitive: false },
    { key: 'aguardando', label: 'Aguardando Turma', value: alunosAguardando.length, icon: Clock, color: 'text-orange-500', sensitive: false },
    { key: 'totalMensalidades', label: 'Receita Mensal (Mensalidades)', value: `R$ ${fmt(totalMensalidades)}`, icon: DollarSign, color: 'text-emerald-600', sensitive: true },
    { key: 'ticket', label: 'Ticket Médio', value: `R$ ${fmt(ticketMedio)}`, icon: DollarSign, color: 'text-indigo-500', sensitive: true },
    { key: 'receita', label: 'Receita Total x Recebida', value: `R$ ${fmt(receitaRecebida)} / R$ ${fmt(receitaTotal)}`, icon: TrendingUp, color: 'text-emerald-500', sensitive: true },
    { key: 'trocando', label: 'Alunos Trocando de Livro', value: turmasFinalizando.length, icon: BookOpen, color: 'text-blue-500', sensitive: false },
    { key: 'despesa', label: 'Despesa Total', value: `R$ ${fmt(despesaTotal)}`, icon: TrendingDown, color: 'text-red-500', sensitive: true },
    { key: 'lucro', label: 'Lucro Real', value: `R$ ${fmt(lucroReal)}`, icon: DollarSign, color: lucroReal >= 0 ? 'text-emerald-500' : 'text-red-500', sensitive: true },
    { key: 'estoque', label: 'Estoque de Livros', value: estoque.reduce((s, e) => s + e.quantidade, 0), icon: Package, color: 'text-violet-500', sensitive: false },
    { key: 'entregas', label: 'Entregas de Livro', value: entregasPendentes.length, icon: Gift, color: 'text-pink-500', sensitive: false },
  ];

  const canSeeSensitive = isAdmin || isFranqueado || hasPermissao('ver_receitas_despesas');
  const cards = canSeeSensitive ? allCards : allCards.filter(c => !c.sensitive);

  const handleEstoqueChange = (estoqueItem: any, delta: number) => {
    const newQty = Math.max(0, estoqueItem.quantidade + delta);
    upsertEstoque.mutate({ escola_id: estoqueItem.escola_id, livro_id: estoqueItem.livro_id, quantidade: newQty });
  };

  const handleSelectMatricula = (mat: any) => {
    setForm(f => ({
      ...f,
      nome: mat.nome_aluno || '',
      cpf: mat.cpf_aluno || '',
      data_nascimento: mat.data_nascimento_aluno || '',
      matricula_id: mat.id,
    }));
  };

  const [marcarRetroativasPagas, setMarcarRetroativasPagas] = useState(false);

  const generateReceitas = async (escolaId: string, alunoId: string, plano: any, taxaMatricula: number, dataPrimeiraMensalidade: string, dataInicio: string) => {
    const receitasToInsert: any[] = [];
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    // Taxa de matrícula
    if (taxaMatricula > 0) {
      const dt = new Date(dataInicio + 'T12:00:00');
      receitasToInsert.push({
        escola_id: escolaId,
        aluno_id: alunoId,
        tipo: 'taxa_matricula',
        valor: taxaMatricula,
        data_vencimento: dataInicio,
        pago: marcarRetroativasPagas && dataInicio < todayStr,
        data_pagamento: marcarRetroativasPagas && dataInicio < todayStr ? dataInicio : null,
        valor_pago: marcarRetroativasPagas && dataInicio < todayStr ? taxaMatricula : 0,
        mes_referencia: dt.getMonth() + 1,
        ano_referencia: dt.getFullYear(),
        total_parcelas: 1,
        parcela_atual: 1,
      });
    }

    // Material (if mensalidade_material)
    if (plano?.tipo === 'mensalidade_material' && Number(plano.valor_material || 0) > 0) {
      const matParcelas = Number(plano.valor_material_parcelas) || 1;
      const matValorParcela = Number(plano.valor_material) / matParcelas;
      const dtBase = new Date(dataInicio + 'T12:00:00');
      for (let i = 0; i < matParcelas; i++) {
        const venc = addMonths(dtBase, i);
        const vencStr = format(venc, 'yyyy-MM-dd');
        const isPast = marcarRetroativasPagas && vencStr < todayStr;
        receitasToInsert.push({
          escola_id: escolaId,
          aluno_id: alunoId,
          tipo: 'material',
          valor: matValorParcela,
          data_vencimento: vencStr,
          pago: isPast,
          data_pagamento: isPast ? vencStr : null,
          valor_pago: isPast ? matValorParcela : 0,
          mes_referencia: venc.getMonth() + 1,
          ano_referencia: venc.getFullYear(),
          total_parcelas: matParcelas,
          parcela_atual: i + 1,
        });
      }
      // Create entregas_livro entry for tracking delivery
      const turma = turmas.find(t => t.id === form.turma_id);
      let turmaLivroId = (turma as any)?.livro_id || null;
      // Fallback: se a turma não tem livro_id, buscar o primeiro livro do curso
      if (!turmaLivroId && (turma as any)?.curso_id) {
        const cursoLivro = livros.find(l => (l as any).curso_id === (turma as any).curso_id);
        if (cursoLivro) turmaLivroId = cursoLivro.id;
      }
      const livroNome = livros.find(l => l.id === turmaLivroId)?.nome || 'Material Didático';
      await supabase.from('entregas_livro').insert({
        escola_id: escolaId,
        aluno_id: alunoId,
        livro_id: turmaLivroId,
        livro_nome: livroNome,
        valor_pago: Number(plano.valor_material || 0),
        entregue: false,
      } as any);
    }

    // Mensalidades / parcelas
    const qtdParcelas = plano?.quantidade_parcelas || 1;
    const valorParcela = plano?.tipo === 'all_inclusive'
      ? Number(plano.valor_parcela_unica || 0)
      : Number(plano?.valor_mensalidade || 0);

    if (valorParcela > 0) {
      const baseDate = new Date(dataPrimeiraMensalidade + 'T12:00:00');
      for (let i = 0; i < qtdParcelas; i++) {
        const vencimento = addMonths(baseDate, i);
        const dateStr = format(vencimento, 'yyyy-MM-dd');
        const isPast = marcarRetroativasPagas && dateStr < todayStr;
        receitasToInsert.push({
          escola_id: escolaId,
          aluno_id: alunoId,
          tipo: 'mensalidade',
          valor: valorParcela,
          data_vencimento: dateStr,
          pago: isPast,
          data_pagamento: isPast ? dateStr : null,
          valor_pago: isPast ? valorParcela : 0,
          mes_referencia: vencimento.getMonth() + 1,
          ano_referencia: vencimento.getFullYear(),
          total_parcelas: qtdParcelas,
          parcela_atual: i + 1,
        });
      }
    }

    // Batch insert with error handling
    if (receitasToInsert.length === 0) {
      toast.warning('Nenhuma parcela gerada — verifique o plano financeiro do aluno.');
      return;
    }
    let failCount = 0;
    for (const r of receitasToInsert) {
      try {
        await createReceita.mutateAsync(r);
      } catch (err) {
        failCount++;
        console.error('Erro ao criar receita:', err, r);
      }
    }
    if (failCount > 0) {
      toast.error(`${failCount} parcela(s) falharam ao ser criadas. Verifique o financeiro.`);
    }
  };

  const handleCreateAluno = async (origem: string) => {
    if (submitting) return;
    if (!form.nome || !escolaIds?.length) { toast.error('Preencha o nome do aluno'); return; }
    setSubmitting(true);
    try {
    if (!form.plano_id) { toast.error('Selecione um plano financeiro para gerar as parcelas'); return; }
    if (form.plano_id !== 'novo') {
      const selPlano = planos.find(p => p.id === form.plano_id);
      if (selPlano && (selPlano.valor_mensalidade || 0) === 0 && (selPlano.valor_material || 0) === 0 && (selPlano.valor_parcela_unica || 0) === 0) {
        toast.warning('Atenção: Este plano possui todos os valores zerados. Nenhuma parcela financeira será gerada.');
      }
    }
    const aguardando = !form.turma_id || form.turma_id === 'aguardando';
    const alunoData: any = {
      nome: form.nome,
      cpf: form.cpf || null,
      rg: form.rg || null,
      data_nascimento: form.data_nascimento || null,
      genero: form.genero || null,
      escola_id: escolaIds[0],
      responsavel_nome: form.responsavel_nome || null,
      responsavel_cpf: form.responsavel_cpf || null,
      responsavel_telefone: form.responsavel_telefone || null,
      disponibilidade_dias: aguardando ? form.disponibilidade_dias || null : null,
      aguardando_turma: aguardando,
      matricula_origem: origem,
      status: 'ativo',
      endereco: form.endereco || null,
      nacionalidade: form.nacionalidade || null,
      telefone: form.telefone || null,
      profissao: form.profissao || null,
      estado_civil: form.estado_civil || null,
      email: form.email || null,
    };

    const { error } = await createAluno(alunoData);
    if (error) return;

    const { data: newAlunos } = await supabase.from('alunos').select('id').eq('nome', form.nome).eq('escola_id', escolaIds[0]).order('created_at', { ascending: false }).limit(1);
    const alunoId = newAlunos?.[0]?.id;
    if (!alunoId) return;

    if (form.turma_id && form.turma_id !== 'aguardando') {
      await supabase.from('turma_alunos').insert({ turma_id: form.turma_id, aluno_id: alunoId });
      if (form.step_atual) {
        await supabase.from('turmas').update({ aula_atual: Number(form.step_atual) }).eq('id', form.turma_id);

        // Verifica se a turma tem cronograma gerado; se não, alerta o usuário
        const { count: aulasCount } = await supabase
          .from('turma_aulas')
          .select('id', { count: 'exact', head: true })
          .eq('turma_id', form.turma_id);
        if (!aulasCount || aulasCount < Number(form.step_atual)) {
          toast.warning('Cronograma da turma incompleto', {
            description: 'Abra a turma no módulo Pedagógico e use "Reparar Cronograma" para regenerar o calendário.',
            duration: 6000,
          });
        }
      }
    }

    let plano = planos.find(p => p.id === form.plano_id);
    let planoIdForContrato = form.plano_id || null;

    // Se "novo", criar plano individual vinculado ao aluno
    if (form.plano_id === 'novo') {
      const descontoCalc = (() => {
        const orig = Number(form.novo_valor_original);
        const bolsa = Number(form.novo_valor_bolsa);
        if (orig > 0 && bolsa > 0 && orig > bolsa) return Number(((1 - bolsa / orig) * 100).toFixed(0));
        return null;
      })();
      const novoPlanoData: any = {
        escola_id: escolaIds[0],
        nome: `Plano - ${form.nome}`,
        tipo: form.novo_tipo,
        valor_mensalidade: form.novo_tipo === 'mensalidade_material' ? Number(form.novo_valor_bolsa) || null : null,
        valor_material: form.novo_tipo === 'mensalidade_material' ? Number(form.novo_valor_material) || null : null,
        valor_parcela_unica: form.novo_tipo === 'all_inclusive' ? Number(form.novo_valor_parcela_unica) || null : null,
        quantidade_parcelas: Number(form.novo_parcelas) || 1,
        valor_mensalidade_original: form.novo_tipo === 'mensalidade_material' ? Number(form.novo_valor_original) || null : null,
        valor_material_parcelas: form.novo_tipo === 'mensalidade_material' ? Number(form.novo_parcelas_material) || 1 : 1,
        dia_vencimento: Number(form.novo_dia_vencimento) || null,
        percentual_desconto: descontoCalc,
        ativo: true,
        aluno_id: alunoId,
      };
      const { data: inserted, error: planoErr } = await supabase.from('planos_precos').insert(novoPlanoData).select().single();
      if (planoErr) { toast.error('Erro ao criar plano: ' + planoErr.message); return; }
      plano = inserted as any;
      planoIdForContrato = inserted.id;
    }

    const qtdParcelas = plano?.quantidade_parcelas || 6;
    const dataFim = format(addMonths(new Date(form.data_inicio + 'T12:00:00'), qtdParcelas), 'yyyy-MM-dd');
    const contratoData: any = {
      escola_id: escolaIds[0],
      aluno_id: alunoId,
      plano_id: planoIdForContrato,
      turma_id: form.turma_id && form.turma_id !== 'aguardando' ? form.turma_id : null,
      valor_mensalidade: plano?.tipo === 'all_inclusive' ? 0 : Number(plano?.valor_mensalidade || 0),
      valor_material: plano?.tipo === 'all_inclusive' ? Number(plano?.valor_parcela_unica || 0) : Number(plano?.valor_material || 0),
      taxa_matricula: Number(form.taxa_matricula || 0),
      quantidade_parcelas: qtdParcelas,
      data_inicio: form.data_inicio,
      data_fim: dataFim,
      status: 'ativo',
    };
    createContrato.mutate(contratoData);

    // Auto-generate receitas
    await generateReceitas(
      escolaIds[0], alunoId, plano,
      Number(form.taxa_matricula || 0),
      form.data_primeira_mensalidade,
      form.data_inicio
    );

    // Generate contract PDF
    const globalTemplate = templates.find((t: any) => t.ativo && t.is_global);
    const escolaTemplate = templates.find((t: any) => t.ativo && !t.is_global && t.escola_id === escolaIds[0]);
    const matParcelas = Number(form.parcelas_material) || 1;
    const valorMat = Number(plano?.valor_material || 0);
    await generateContratoPdf({
      nomeAluno: form.nome,
      cpfAluno: form.cpf || '-',
      rgAluno: form.rg || undefined,
      dataNascimento: form.data_nascimento || '-',
      enderecoAluno: form.endereco || undefined,
      nacionalidadeAluno: form.nacionalidade || undefined,
      estadoCivilAluno: form.estado_civil || undefined,
      profissaoAluno: form.profissao || undefined,
      responsavelNome: form.responsavel_nome || undefined,
      responsavelCpf: form.responsavel_cpf || undefined,
      escolaNome: escolaNome,
      valorMensalidade: plano?.tipo === 'all_inclusive' ? 0 : Number(plano?.valor_mensalidade || 0),
      valorMaterial: valorMat,
      taxaMatricula: Number(form.taxa_matricula || 0),
      quantidadeParcelas: plano?.quantidade_parcelas || 1,
      dataInicio: form.data_inicio,
      turmaNome: turmas.find(t => t.id === form.turma_id)?.nome,
      planoNome: plano?.nome,
      clausulas: (globalTemplate?.clausulas as string[]) || [],
      templateConteudo: globalTemplate?.conteudo || undefined,
      razaoSocial: escolaTemplate?.razao_social || undefined,
      cnpj: escolaTemplate?.cnpj || undefined,
      enderecoEscola: escolaTemplate?.endereco_escola || undefined,
      socioNome: escolaTemplate?.socio_nome || undefined,
      socioNacionalidade: escolaTemplate?.socio_nacionalidade || undefined,
      socioEstadoCivil: escolaTemplate?.socio_estado_civil || undefined,
      socioProfissao: escolaTemplate?.socio_profissao || undefined,
      socioCpf: escolaTemplate?.socio_cpf || undefined,
      socioRg: escolaTemplate?.socio_rg || undefined,
      socioEndereco: escolaTemplate?.socio_endereco || undefined,
      cidadeFranquia: escolaTemplate?.cidade_franquia || undefined,
      papelTimbradoUrl: escolaTemplate?.papel_timbrado_url || globalTemplate?.papel_timbrado_url || undefined,
      valorMensalidadeOriginal: plano?.valor_mensalidade_original ?? undefined,
      percentualDesconto: plano?.percentual_desconto ?? undefined,
      diaVencimento: plano?.dia_vencimento ?? undefined,
      parcelasMaterial: matParcelas,
      valorParcelaMaterial: matParcelas > 0 ? valorMat / matParcelas : valorMat,
      dataPrimeiraMensalidade: form.data_primeira_mensalidade,
      cursoNome: (() => {
        const turma = turmas.find(t => t.id === form.turma_id);
        const curso = cursos.find(c => c.id === (turma as any)?.curso_id);
        return curso?.nome || undefined;
      })(),
    });

    // Upload de documentos (aluno existente)
    if (documentFiles.length > 0) {
      for (const file of documentFiles) {
        const sanitizedName = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '');
        const filePath = `${escolaIds[0]}/${alunoId}/${Date.now()}_${sanitizedName}`;
        const { error: uploadErr } = await supabase.storage.from('aluno-documentos').upload(filePath, file);
        if (uploadErr) { toast.error(`Erro ao enviar ${file.name}`); continue; }
        const { data: urlData } = supabase.storage.from('aluno-documentos').getPublicUrl(filePath);
        await supabase.from('aluno_documentos').insert({
          aluno_id: alunoId,
          escola_id: escolaIds[0],
          nome: file.name,
          url: urlData.publicUrl,
          tamanho: file.size,
        });
      }
    }

    setContratoGerado(true);
    toast.success('Contrato gerado! Confira o PDF aberto em nova aba.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignTurma = async (alunoId: string, turmaId: string) => {
    await supabase.from('turma_alunos').insert({ turma_id: turmaId, aluno_id: alunoId });
    await updateAluno(alunoId, { aguardando_turma: false } as any);
    await supabase.from('contratos').update({ turma_id: turmaId } as any).eq('aluno_id', alunoId).is('turma_id', null);
    setAssignTurmaOpen(null);
    fetchAlunos();
    toast.success('Aluno atribuído à turma!');
  };

  const handleOpenAlunoContrato = (aluno: any) => {
    const contrato = contratos.find((c: any) => c.aluno_id === aluno.id && c.status === 'ativo');
    setSelectedAluno({ ...aluno, contrato });
    if (contrato) {
      setEditForm({
        plano_id: contrato.plano_id || '',
        valor_mensalidade: String(contrato.valor_mensalidade || 0),
        valor_material: String(contrato.valor_material || 0),
        taxa_matricula: String(contrato.taxa_matricula || 0),
        quantidade_parcelas: String(contrato.quantidade_parcelas || 1),
        data_inicio: contrato.data_inicio || '',
        data_fim: contrato.data_fim || '',
        status: contrato.status || 'ativo',
      });
    }
  };

  const handleSaveContrato = () => {
    if (!selectedAluno?.contrato) return;
    updateContrato.mutate({
      id: selectedAluno.contrato.id,
      plano_id: editForm.plano_id || null,
      valor_mensalidade: Number(editForm.valor_mensalidade),
      valor_material: Number(editForm.valor_material),
      taxa_matricula: Number(editForm.taxa_matricula),
      quantidade_parcelas: Number(editForm.quantidade_parcelas),
      data_inicio: editForm.data_inicio,
      data_fim: editForm.data_fim || null,
      status: editForm.status,
    });
    toast.success('Contrato atualizado!');
    setSelectedAluno(null);
    setEditContratoOpen(false);
  };

  const handleDeleteContrato = async () => {
    if (!deleteContratoId) return;
    // Delete unpaid receitas for this aluno
    const contrato = contratos.find((c: any) => c.id === deleteContratoId);
    if (contrato) {
      const pendentes = receitas.filter(r => r.aluno_id === (contrato as any).aluno_id && !r.pago);
      for (const r of pendentes) {
        deleteReceita.mutate(r.id);
      }
    }
    deleteContrato.mutate(deleteContratoId);
    setDeleteContratoId(null);
    setSelectedAluno(null);
  };

  const renderFormFields = (showExistente: boolean) => (
    <div className="space-y-4 max-h-[60vh] overflow-auto pr-2">
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Nome Completo</Label><Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
        <div><Label>CPF</Label><Input value={form.cpf} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} /></div>
        <div><Label>Data de Nascimento</Label><Input type="date" value={form.data_nascimento} onChange={e => setForm(f => ({ ...f, data_nascimento: e.target.value }))} /></div>
        <div><Label>RG</Label><Input value={form.rg} onChange={e => setForm(f => ({ ...f, rg: e.target.value }))} /></div>
        <div>
          <Label>Gênero</Label>
          <Select value={form.genero} onValueChange={v => setForm(f => ({ ...f, genero: v }))}>
            <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="M">Masculino</SelectItem>
              <SelectItem value="F">Feminino</SelectItem>
              <SelectItem value="Outro">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>CEP</Label>
          <Input value={form.cep} onChange={e => handleCepChange(e.target.value)} placeholder="00000-000" maxLength={9} />
          {cepLoading && <p className="text-xs text-muted-foreground mt-1">Buscando endereço...</p>}
        </div>
        <div><Label>Endereço</Label><Input value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} placeholder="Rua, número, bairro, cidade - UF" /></div>
        <div><Label>Nacionalidade</Label><Input value={form.nacionalidade} onChange={e => setForm(f => ({ ...f, nacionalidade: e.target.value }))} placeholder="Brasileiro(a)" /></div>
        <div><Label>Telefone</Label><Input value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} placeholder="(00) 00000-0000" /></div>
        <div><Label>Profissão</Label><Input value={form.profissao} onChange={e => setForm(f => ({ ...f, profissao: e.target.value }))} /></div>
        <div>
          <Label>Estado Civil</Label>
          <Select value={form.estado_civil} onValueChange={v => setForm(f => ({ ...f, estado_civil: v }))}>
            <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Solteiro(a)">Solteiro(a)</SelectItem>
              <SelectItem value="Casado(a)">Casado(a)</SelectItem>
              <SelectItem value="Divorciado(a)">Divorciado(a)</SelectItem>
              <SelectItem value="Viúvo(a)">Viúvo(a)</SelectItem>
              <SelectItem value="União Estável">União Estável</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@exemplo.com" /></div>
      </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium text-muted-foreground">Responsável / Responsável Financeiro</Label>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Nome</Label><Input value={form.responsavel_nome} onChange={e => setForm(f => ({ ...f, responsavel_nome: e.target.value }))} /></div>
            <div><Label>CPF</Label><Input value={form.responsavel_cpf} onChange={e => setForm(f => ({ ...f, responsavel_cpf: e.target.value }))} /></div>
            <div><Label>Telefone</Label><Input value={form.responsavel_telefone} onChange={e => setForm(f => ({ ...f, responsavel_telefone: e.target.value }))} /></div>
          </div>
        </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Turma</Label>
          <Select value={form.turma_id} onValueChange={v => setForm(f => ({ ...f, turma_id: v }))}>
            <SelectTrigger><SelectValue placeholder="Selecione a turma" /></SelectTrigger>
            <SelectContent>
              {turmas.filter(t => t.status === 'aberta').map(t => (
                <SelectItem key={t.id} value={t.id}>
                  <span className="flex items-center gap-2">
                    {t.nome} {t.dias_semana && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{t.dias_semana}</Badge>} {t.horario && `- ${t.horario}`}
                  </span>
                </SelectItem>
              ))}
              <SelectItem value="aguardando">Turma não criada</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Plano <span className="text-destructive">*</span></Label>
          <Select value={form.plano_id} onValueChange={v => {
            if (v === 'novo') {
              setForm(f => ({ ...f, plano_id: 'novo' }));
            } else {
              const p = planosGerais.find(pl => pl.id === v);
              setForm(f => ({ ...f, plano_id: v, parcelas_material: String(p?.valor_material_parcelas || 1) }));
            }
          }}>
            <SelectTrigger><SelectValue placeholder="Selecione o plano" /></SelectTrigger>
            <SelectContent>
              {planosGerais.filter(p => p.ativo).map(p => (
                <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
              ))}
              <SelectItem value="novo">+ Criar novo plano para o aluno</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {form.plano_id === 'novo' && (
        <div className="rounded-lg border border-dashed border-primary/40 bg-muted/30 p-4 space-y-3">
          <p className="text-sm font-medium text-primary">Novo plano exclusivo para este aluno</p>
          <div>
            <Label>Tipo</Label>
            <Select value={form.novo_tipo} onValueChange={(v: any) => setForm(f => ({ ...f, novo_tipo: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mensalidade_material">Mensalidade + Material</SelectItem>
                <SelectItem value="all_inclusive">All Inclusive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.novo_tipo === 'mensalidade_material' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Valor Original</Label><Input type="number" value={form.novo_valor_original} onChange={e => setForm(f => ({ ...f, novo_valor_original: e.target.value }))} placeholder="0.00" /></div>
                <div><Label>Valor com Bolsa</Label><Input type="number" value={form.novo_valor_bolsa} onChange={e => setForm(f => ({ ...f, novo_valor_bolsa: e.target.value }))} placeholder="0.00" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Valor Material</Label><Input type="number" value={form.novo_valor_material} onChange={e => setForm(f => ({ ...f, novo_valor_material: e.target.value }))} placeholder="0.00" /></div>
                <div><Label>Parcelas Material</Label><Input type="number" value={form.novo_parcelas_material} onChange={e => setForm(f => ({ ...f, novo_parcelas_material: e.target.value }))} min="1" /></div>
              </div>
            </>
          ) : (
            <div><Label>Valor Parcela Única</Label><Input type="number" value={form.novo_valor_parcela_unica} onChange={e => setForm(f => ({ ...f, novo_valor_parcela_unica: e.target.value }))} placeholder="0.00" /></div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Qtd Parcelas</Label><Input type="number" value={form.novo_parcelas} onChange={e => setForm(f => ({ ...f, novo_parcelas: e.target.value }))} min="1" /></div>
            <div><Label>Dia Vencimento</Label><Input type="number" value={form.novo_dia_vencimento} onChange={e => setForm(f => ({ ...f, novo_dia_vencimento: e.target.value }))} min="1" max="31" placeholder="Ex: 10" /></div>
          </div>
        </div>
      )}
      {selectedPlano && form.plano_id !== 'novo' && (
        <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
          <p className="font-medium">Valores do plano: {selectedPlano.nome}</p>
          {selectedPlano.tipo === 'all_inclusive' ? (
            <p>All Inclusive: R$ {Number(selectedPlano.valor_parcela_unica || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em {selectedPlano.quantidade_parcelas}x</p>
          ) : (
            <>
              {selectedPlano.valor_mensalidade_original && selectedPlano.valor_mensalidade_original !== selectedPlano.valor_mensalidade ? (
                <>
                  <p className="line-through text-muted-foreground">De: R$ {Number(selectedPlano.valor_mensalidade_original).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p>Mensalidade (com bolsa): R$ {Number(selectedPlano.valor_mensalidade || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    {selectedPlano.percentual_desconto && <span className="ml-2 text-emerald-600 font-medium">({selectedPlano.percentual_desconto}% de bolsa)</span>}
                  </p>
                </>
              ) : (
                <p>Mensalidade: R$ {Number(selectedPlano.valor_mensalidade || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              )}
              <p>Material: R$ {Number(selectedPlano.valor_material || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                {selectedPlano.valor_material_parcelas > 1 && ` (${selectedPlano.valor_material_parcelas}x)`}
              </p>
            </>
          )}
          {selectedPlano.dia_vencimento && <p>Vencimento: dia {selectedPlano.dia_vencimento}</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div><Label>Taxa de Matrícula</Label><Input type="number" value={form.taxa_matricula} onChange={e => setForm(f => ({ ...f, taxa_matricula: e.target.value }))} placeholder="0.00" /></div>
        <div><Label>Parcelas Material</Label><Input type="number" value={form.parcelas_material} onChange={e => setForm(f => ({ ...f, parcelas_material: e.target.value }))} min="1" /></div>
        <div><Label>Data Contrato</Label><Input type="date" value={form.data_inicio} onChange={e => setForm(f => ({ ...f, data_inicio: e.target.value }))} /></div>
        <div><Label className="whitespace-nowrap">1ª Mensalidade</Label><Input type="date" value={form.data_primeira_mensalidade} onChange={e => setForm(f => ({ ...f, data_primeira_mensalidade: e.target.value }))} /></div>
      </div>
      {form.turma_id === 'aguardando' && (
        <div><Label>Disponibilidade (dias/horários)</Label><Input value={form.disponibilidade_dias} onChange={e => setForm(f => ({ ...f, disponibilidade_dias: e.target.value }))} placeholder="Ex: Seg e Qua à tarde" /></div>
      )}
      {showExistente && (
        <div><Label>Step atual do aluno</Label><Input type="number" value={form.step_atual} onChange={e => setForm(f => ({ ...f, step_atual: e.target.value }))} placeholder="Número do step" /></div>
      )}
      {showExistente && (
        <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-3">
          <input
            type="checkbox"
            id="retroativas"
            checked={marcarRetroativasPagas}
            onChange={e => setMarcarRetroativasPagas(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          <Label htmlFor="retroativas" className="text-sm cursor-pointer">Marcar parcelas retroativas como pagas</Label>
        </div>
      )}
      {showExistente && (
        <div className="space-y-2">
          <Label>Documentos do aluno</Label>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 cursor-pointer rounded-lg border border-dashed border-border px-4 py-2 text-sm text-muted-foreground hover:bg-muted/50 transition-colors">
              <Upload className="h-4 w-4" />
              Selecionar arquivos
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="hidden"
                onChange={e => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) setDocumentFiles(prev => [...prev, ...files]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {documentFiles.length > 0 && (
            <div className="space-y-1">
              {documentFiles.map((f, i) => (
                <div key={i} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-1.5 text-sm">
                  <span className="truncate max-w-[300px]">{f.name}</span>
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => setDocumentFiles(prev => prev.filter((_, idx) => idx !== i))}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderDialogContent = () => {
    switch (activeCard) {
      case 'ativos':
        return (
          <Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>CPF</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
            <TableBody>{alunosAtivos.map(a => (
              <TableRow key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleOpenAlunoContrato(a)}>
                <TableCell>{a.nome}</TableCell>
                <TableCell>{a.cpf || '-'}</TableCell>
                <TableCell><Badge variant="secondary">Ativo</Badge></TableCell>
                <TableCell className="text-right"><Button size="icon" variant="ghost" className="h-7 w-7"><Edit className="h-3.5 w-3.5" /></Button></TableCell>
              </TableRow>
            ))}</TableBody></Table>
        );
      case 'trancados':
        return (
          <Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Data Trancamento</TableHead></TableRow></TableHeader>
            <TableBody>{alunosTrancados.map(a => (<TableRow key={a.id}><TableCell>{a.nome}</TableCell><TableCell>{a.data_trancamento || '-'}</TableCell></TableRow>))}</TableBody></Table>
        );
      case 'cancelados':
        return (
          <Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Data Cancelamento</TableHead></TableRow></TableHeader>
            <TableBody>{canceladosMes.map(a => (<TableRow key={a.id}><TableCell>{a.nome}</TableCell><TableCell>{a.data_cancelamento || '-'}</TableCell></TableRow>))}</TableBody></Table>
        );
      case 'aguardando':
        return (
          <div className="space-y-3">
            {alunosAguardando.map(a => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium text-sm">{a.nome}</p>
                  <p className="text-xs text-muted-foreground">{a.disponibilidade_dias || 'Sem disponibilidade informada'}</p>
                </div>
                {assignTurmaOpen === a.id ? (
                  <Select onValueChange={v => handleAssignTurma(a.id, v)}>
                    <SelectTrigger className="w-[280px]"><SelectValue placeholder="Selecione turma" /></SelectTrigger>
                    <SelectContent>
                      {turmas.filter(t => t.status === 'aberta').map(t => {
                        const horario = t.horario ? String(t.horario).substring(0, 5) : null;
                        const prof = professores?.find(p => p.user_id === t.professor_id);
                        const profNome = prof?.nome?.split(' ')[0];
                        return (
                          <SelectItem key={t.id} value={t.id}>
                            <span className="flex items-center gap-1.5 flex-wrap">
                              <span>{t.nome}</span>
                              {t.dias_semana && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{t.dias_semana}</Badge>}
                              {horario && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{horario}</Badge>}
                              {profNome && <span className="text-xs text-muted-foreground">· Prof. {profNome}</span>}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setAssignTurmaOpen(a.id)}>Colocar em Turma</Button>
                )}
              </div>
            ))}
            {alunosAguardando.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhum aluno aguardando turma.</p>}
          </div>
        );
      case 'receita':
        return (
          <Table><TableHeader><TableRow><TableHead>Tipo</TableHead><TableHead>Valor</TableHead><TableHead>Pago</TableHead></TableRow></TableHeader>
            <TableBody>{receitasMes.map(r => (<TableRow key={r.id}><TableCell className="capitalize">{r.tipo.replace('_', ' ')}</TableCell><TableCell>R$ {Number(r.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell><TableCell><Badge variant={r.pago ? 'default' : 'secondary'}>{r.pago ? 'Sim' : 'Não'}</Badge></TableCell></TableRow>))}</TableBody></Table>
        );
      case 'estoque':
        return (
          <div className="space-y-3">
            {estoque.map(e => (
              <div key={e.id} className="flex items-center justify-between rounded-lg border p-3">
                <span className="text-sm font-medium">{(e as any).ped_livros?.nome || 'Livro'}</span>
                <div className="flex items-center gap-2">
                  <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => handleEstoqueChange(e, -1)}><Minus className="h-3 w-3" /></Button>
                  <span className="w-8 text-center font-mono text-sm">{e.quantidade}</span>
                  <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => handleEstoqueChange(e, 1)}><Plus className="h-3 w-3" /></Button>
                </div>
              </div>
            ))}
            {estoque.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhum livro no estoque.</p>}
          </div>
        );
      case 'entregas':
        const handleMarcarEntregue = async () => {
          if (!entregaConfirmItem) return;
          const { error } = await supabase.from('entregas_livro').update({ 
            entregue: true, 
            data_entrega: entregaConfirmDate,
            livro_nome: entregaConfirmLivro || entregaConfirmItem.livro_nome 
          }).eq('id', entregaConfirmItem.id);
          if (error) { toast.error('Erro ao marcar entrega'); return; }
          toast.success('Livro marcado como entregue!');
          qc.invalidateQueries({ queryKey: ['entregas_livro'] });
          setEntregaConfirmOpen(false);
          setEntregaConfirmItem(null);
        };
        return (
          <div className="space-y-3">
            {entregasPendentes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma entrega pendente (somente livros pagos aparecem aqui).</p>
            ) : entregasPendentes.map((e: any) => {
              const alunoNome = alunos.find(a => a.id === e.aluno_id)?.nome || '—';
              return (
                <div key={e.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{alunoNome}</p>
                    <p className="text-xs text-muted-foreground">{e.livro_nome} — R$ {Number(e.valor_pago || 0).toFixed(2).replace('.', ',')}</p>
                  </div>
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={() => {
                    setEntregaConfirmItem(e);
                    setEntregaConfirmLivro(e.livro_nome);
                    setEntregaConfirmDate(format(new Date(), 'yyyy-MM-dd'));
                    setEntregaConfirmOpen(true);
                  }}>
                    <Check className="h-3.5 w-3.5" /> Marcar Entregue
                  </Button>
                </div>
              );
            })}
            {/* Confirm delivery dialog */}
            <Dialog open={entregaConfirmOpen} onOpenChange={setEntregaConfirmOpen}>
              <DialogContent className="max-w-sm">
                <DialogHeader><DialogTitle>Confirmar Entrega</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Módulo / Livro</Label>
                    <Input value={entregaConfirmLivro} onChange={e => setEntregaConfirmLivro(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Data de Entrega</Label>
                    <Input type="date" value={entregaConfirmDate} onChange={e => setEntregaConfirmDate(e.target.value)} />
                  </div>
                  <Button className="w-full" onClick={handleMarcarEntregue}>Confirmar Entrega</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        );
      default:
        return <p className="text-sm text-muted-foreground">Sem dados detalhados.</p>;
    }
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Minha Escola</h1>
            <p className="text-muted-foreground text-sm">Visão geral administrativa</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            {(isFranqueado || isAdmin || isAdm || hasPermissao('lancar_recebimento')) && (
              <Button className="bg-green-600 hover:bg-green-700 text-white gap-2" onClick={() => setShowLancarRecebimento(true)}>
                <Banknote className="h-4 w-4" /> Lançar Recebimento
              </Button>
            )}
            {(isFranqueado || isAdmin || isAdm || hasPermissao('alterar_vencimento')) && (
              <Button className="bg-yellow-500 hover:bg-yellow-600 text-white gap-2" onClick={() => setShowAlterarVencimento(true)}>
                <CalendarClock className="h-4 w-4" /> Alterar Vencimento
              </Button>
            )}
            {(isFranqueado || isAdmin || hasPermissao('ver_financeiro')) && (
              <Button variant="outline" className="gap-2" onClick={() => setShowConfigJuros(true)}>
                <Percent className="h-4 w-4" /> Juros por Atraso
              </Button>
            )}
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2" onClick={() => { resetForm(); setNovoAlunoOpen(true); setNovoAlunoTab(null); setNovoAlunoSubStep(null); }}>
              <UserPlus className="h-4 w-4" /> Novo Aluno
            </Button>
            <Select value={String(selectedMes)} onValueChange={v => setSelectedMes(Number(v))}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>{MESES.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={String(selectedAno)} onValueChange={v => setSelectedAno(Number(v))}>
              <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
              <SelectContent>{[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card, i) => (
            <motion.div key={card.key} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveCard(card.key)}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.label}</CardTitle>
                  <card.icon className={`h-4 w-4 ${card.color}`} />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{card.value}</p>
                  {card.sub && <p className="text-xs text-muted-foreground mt-1">{card.sub}</p>}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Detail Dialog */}
        <Dialog open={!!activeCard} onOpenChange={o => { if (!o) { setActiveCard(null); setAssignTurmaOpen(null); } }}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
            <DialogHeader><DialogTitle>{cards.find(c => c.key === activeCard)?.label || 'Detalhes'}</DialogTitle></DialogHeader>
            {renderDialogContent()}
          </DialogContent>
        </Dialog>

        {/* Aluno Contrato Dialog */}
        <Dialog open={!!selectedAluno} onOpenChange={o => { if (!o) setSelectedAluno(null); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Contrato de {selectedAluno?.nome}</DialogTitle></DialogHeader>
            {selectedAluno?.contrato ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Plano</Label>
                    <Select value={editForm.plano_id} onValueChange={v => setEditForm(f => ({ ...f, plano_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {planos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select value={editForm.status} onValueChange={v => setEditForm(f => ({ ...f, status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ativo">Ativo</SelectItem>
                        <SelectItem value="finalizado">Finalizado</SelectItem>
                        <SelectItem value="cancelado">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><Label>Mensalidade</Label><Input type="number" value={editForm.valor_mensalidade} onChange={e => setEditForm(f => ({ ...f, valor_mensalidade: e.target.value }))} /></div>
                  <div><Label>Material</Label><Input type="number" value={editForm.valor_material} onChange={e => setEditForm(f => ({ ...f, valor_material: e.target.value }))} /></div>
                  <div><Label>Taxa Matrícula</Label><Input type="number" value={editForm.taxa_matricula} onChange={e => setEditForm(f => ({ ...f, taxa_matricula: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><Label>Parcelas</Label><Input type="number" value={editForm.quantidade_parcelas} onChange={e => setEditForm(f => ({ ...f, quantidade_parcelas: e.target.value }))} /></div>
                  <div><Label>Início</Label><Input type="date" value={editForm.data_inicio} onChange={e => setEditForm(f => ({ ...f, data_inicio: e.target.value }))} /></div>
                  <div><Label>Fim</Label><Input type="date" value={editForm.data_fim} onChange={e => setEditForm(f => ({ ...f, data_fim: e.target.value }))} /></div>
                </div>
                <DialogFooter className="gap-2">
                  <Button variant="destructive" size="sm" onClick={() => setDeleteContratoId(selectedAluno.contrato.id)}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Excluir Contrato
                  </Button>
                  <Button onClick={handleSaveContrato}>Salvar Contrato</Button>
                </DialogFooter>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">Este aluno não possui contrato ativo.</p>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Contrato Confirmation */}
        <AlertDialog open={!!deleteContratoId} onOpenChange={o => { if (!o) setDeleteContratoId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir contrato?</AlertDialogTitle>
              <AlertDialogDescription>Esta ação removerá o contrato e todas as receitas pendentes (não pagas) associadas. Esta ação não pode ser desfeita.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteContrato} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Novo Aluno Dialog */}
        <Dialog open={novoAlunoOpen} onOpenChange={o => { if (!o) { setNovoAlunoOpen(false); setNovoAlunoTab(null); setNovoAlunoSubStep(null); } }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Novo Aluno</DialogTitle></DialogHeader>
            {!novoAlunoTab ? (
              <div className="grid grid-cols-2 gap-4">
                {[
                  { key: 'manual', label: 'Cadastrar matrícula nova', desc: 'Novo cadastro completo', icon: UserPlus },
                  { key: 'existente', label: 'Aluno Já Existente', desc: 'Importar aluno do sistema antigo', icon: Users },
                ].map(opt => (
                  <Card key={opt.key} className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-primary/50" onClick={() => { resetForm(); setNovoAlunoTab(opt.key); setNovoAlunoSubStep(opt.key === 'manual' ? 'matricloud_choice' : null); }}>
                    <CardContent className="flex flex-col items-center justify-center p-6 text-center gap-3">
                      <opt.icon className="h-8 w-8 text-primary" />
                      <p className="font-semibold text-sm">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : novoAlunoTab === 'manual' && novoAlunoSubStep === 'matricloud_choice' ? (
              <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={() => { setNovoAlunoTab(null); setNovoAlunoSubStep(null); }}>← Voltar</Button>
                <h3 className="font-semibold">Essa matrícula já foi lançada no Matricloud?</h3>
                <div className="grid grid-cols-2 gap-4">
                  <Card className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-primary/50" onClick={() => setNovoAlunoSubStep('matricloud_select')}>
                    <CardContent className="flex flex-col items-center justify-center p-6 text-center gap-3">
                      <ChevronRight className="h-8 w-8 text-primary" />
                      <p className="font-semibold text-sm">Sim, importar do Matricloud</p>
                      <p className="text-xs text-muted-foreground">Selecionar matrícula já lançada</p>
                    </CardContent>
                  </Card>
                  <Card className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-primary/50" onClick={() => setNovoAlunoSubStep('form')}>
                    <CardContent className="flex flex-col items-center justify-center p-6 text-center gap-3">
                      <UserPlus className="h-8 w-8 text-primary" />
                      <p className="font-semibold text-sm">Não, cadastrar do zero</p>
                      <p className="text-xs text-muted-foreground">Preencher todos os dados manualmente</p>
                    </CardContent>
                  </Card>
                </div>
              </div>
            ) : novoAlunoTab === 'manual' && novoAlunoSubStep === 'matricloud_select' ? (
              <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={() => setNovoAlunoSubStep('matricloud_choice')}>← Voltar</Button>
                <h3 className="font-semibold">Selecione a matrícula do mês</h3>
                {matriculasNaoVinculadas.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhuma matrícula disponível para vincular neste mês.</p>
                ) : (
                  <div className="space-y-2 max-h-[40vh] overflow-auto">
                    {matriculasNaoVinculadas.map(m => (
                      <Card key={m.id} className="cursor-pointer hover:shadow-md transition-shadow border hover:border-primary/50" onClick={() => { handleSelectMatricula(m); setNovoAlunoSubStep('form'); }}>
                        <CardContent className="flex items-center justify-between p-4">
                          <div>
                            <p className="font-medium text-sm">{m.nome_aluno || 'Sem nome'}</p>
                            <p className="text-xs text-muted-foreground">{m.livro_nome} • {m.data_matricula} {m.consultor_nome ? `• ${m.consultor_nome}` : ''}</p>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={() => {
                  if (novoAlunoTab === 'manual') setNovoAlunoSubStep('matricloud_choice');
                  else { setNovoAlunoTab(null); setNovoAlunoSubStep(null); }
                }}>← Voltar</Button>
                <h3 className="font-semibold">
                  {novoAlunoTab === 'manual' ? 'Cadastrar matrícula nova' : 'Aluno Já Existente'}
                </h3>
                {renderFormFields(novoAlunoTab === 'existente')}
                {contratoGerado ? (
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" className="gap-2" onClick={async () => {
                      const plano = planos.find(p => p.id === form.plano_id);
                      const globalTpl = templates.find((t: any) => t.ativo && t.is_global);
                      const escolaTpl = templates.find((t: any) => t.ativo && !t.is_global && t.escola_id === escolaIds[0]);
                      await generateContratoPdf({
                        nomeAluno: form.nome,
                        cpfAluno: form.cpf || '-',
                        rgAluno: form.rg || undefined,
                        dataNascimento: form.data_nascimento || '-',
                        enderecoAluno: form.endereco || undefined,
                        nacionalidadeAluno: form.nacionalidade || undefined,
                        estadoCivilAluno: form.estado_civil || undefined,
                        profissaoAluno: form.profissao || undefined,
                        responsavelNome: form.responsavel_nome || undefined,
                        responsavelCpf: form.responsavel_cpf || undefined,
                        escolaNome: escolaNome,
                        valorMensalidade: plano?.tipo === 'all_inclusive' ? 0 : Number(plano?.valor_mensalidade || 0),
                        valorMaterial: Number(plano?.valor_material || 0),
                        taxaMatricula: Number(form.taxa_matricula || 0),
                        quantidadeParcelas: plano?.quantidade_parcelas || 1,
                        dataInicio: form.data_inicio,
                        turmaNome: turmas.find(t => t.id === form.turma_id)?.nome,
                        planoNome: plano?.nome,
                        clausulas: (globalTpl?.clausulas as string[]) || [],
                        templateConteudo: globalTpl?.conteudo || undefined,
                        razaoSocial: escolaTpl?.razao_social || undefined,
                        cnpj: escolaTpl?.cnpj || undefined,
                        enderecoEscola: escolaTpl?.endereco_escola || undefined,
                        socioNome: escolaTpl?.socio_nome || undefined,
                        socioNacionalidade: escolaTpl?.socio_nacionalidade || undefined,
                        socioEstadoCivil: escolaTpl?.socio_estado_civil || undefined,
                        socioProfissao: escolaTpl?.socio_profissao || undefined,
                        socioCpf: escolaTpl?.socio_cpf || undefined,
                        socioRg: escolaTpl?.socio_rg || undefined,
                        socioEndereco: escolaTpl?.socio_endereco || undefined,
                        cidadeFranquia: escolaTpl?.cidade_franquia || undefined,
                        papelTimbradoUrl: escolaTpl?.papel_timbrado_url || globalTpl?.papel_timbrado_url || undefined,
                        cursoNome: (() => {
                          const turma = turmas.find(t => t.id === form.turma_id);
                          const curso = cursos.find(c => c.id === (turma as any)?.curso_id);
                          return curso?.nome || undefined;
                        })(),
                      });
                    }}>
                      <FileText className="h-4 w-4" /> Baixar Contrato
                    </Button>
                    <Button className="gap-2" onClick={() => { resetForm(); setNovoAlunoOpen(false); setNovoAlunoTab(null); setNovoAlunoSubStep(null); }}>
                      <Check className="h-4 w-4" /> Finalizar Cadastro
                    </Button>
                  </div>
                ) : (
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => { setNovoAlunoOpen(false); setNovoAlunoTab(null); setNovoAlunoSubStep(null); }}>Cancelar</Button>
                    <Button className="gap-2 bg-emerald-600 hover:bg-emerald-700" disabled={!form.plano_id || submitting} onClick={() => handleCreateAluno(novoAlunoTab!)}>
                      <FileText className="h-4 w-4" /> {submitting ? 'Gerando...' : 'Gerar Contrato'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
        <LancarRecebimentoDialog
          open={showLancarRecebimento}
          onOpenChange={setShowLancarRecebimento}
          receitas={filteredReceitasAdmin}
          alunos={alunos}
          onRegistrarRecebimento={data => registrarRecebimento.mutate(data)}
          isPending={registrarRecebimento.isPending}
          escolaNome={escolas.find(e => escolaIds?.includes(e.id))?.nome || ''}
        />
        <AlterarVencimentoDialog
          open={showAlterarVencimento}
          onOpenChange={setShowAlterarVencimento}
          receitas={filteredReceitasAdmin}
          alunos={alunos}
          onUpdate={data => updateReceita.mutate(data)}
          isPending={updateReceita.isPending}
        />
        <ConfigJurosDialog
          open={showConfigJuros}
          onOpenChange={setShowConfigJuros}
          escolas={escolas.filter(e => escolaIds?.includes(e.id)).map(e => ({ id: e.id, nome: e.nome }))}
          defaultEscolaId={escolaFilter !== 'all' ? escolaFilter : undefined}
        />
      </div>
    </AdministrativoLayout>
  );
}
