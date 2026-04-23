import { useState, useMemo, useEffect } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { AlunoFichaDialog } from '@/components/alunos/AlunoFichaDialog';
import { AniversariantesCard } from '@/components/alunos/AniversariantesCard';
import { useAlunos } from '@/hooks/useAlunos';
import { useContratos } from '@/hooks/useContratos';
import { useReceitas } from '@/hooks/useReceitas';
import { usePlanosPrecos } from '@/hooks/usePlanosPrecos';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useTurmas } from '@/hooks/useTurmas';
import { usePresencas } from '@/hooks/usePresencas';
import { useReposicoes } from '@/hooks/useReposicoes';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Search, Edit, Trash2, XCircle, DollarSign, Check, PauseCircle, MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { format, differenceInDays, addDays, addMonths, parseISO } from 'date-fns';

type StatusFilter = 'todos' | 'ativo' | 'trancado' | 'cancelado' | 'finalizado';

export default function AlunosAdmin() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [selectedAluno, setSelectedAluno] = useState<any>(null);
  const [editContratoOpen, setEditContratoOpen] = useState(false);
  const [editParcelasOpen, setEditParcelasOpen] = useState(false);
  const [rescindirId, setRescindirId] = useState<string | null>(null);
  const [excluirId, setExcluirId] = useState<string | null>(null);
  const [trancarId, setTrancarId] = useState<string | null>(null);
  const [dataRetornoTranca, setDataRetornoTranca] = useState('');
  const [editForm, setEditForm] = useState({
    // Aluno
    nome: '', cpf: '', rg: '', email: '', telefone: '', endereco: '', nacionalidade: '',
    profissao: '', estado_civil: '', genero: 'Outro' as string, data_nascimento: '',
    curso_id: '', data_ingresso: '',
    responsavel_nome: '', responsavel_cpf: '', responsavel_telefone: '',
    // Contrato
    plano_id: '', valor_mensalidade: 0, valor_material: 0, taxa_matricula: 0,
    quantidade_parcelas: 1, data_inicio: '', data_fim: '', turma_id: '', template_id: '',
    // Testemunhas
    testemunha1_nome: '', testemunha1_cpf: '', testemunha2_nome: '', testemunha2_cpf: '',
    testemunha1_manual: false, testemunha2_manual: false,
  });
  const [editParcelaValor, setEditParcelaValor] = useState<Record<string, number>>({});
  const [editParcelaVencimento, setEditParcelaVencimento] = useState<Record<string, string>>({});
  const [reorganizarDialog, setReorganizarDialog] = useState<{ receitaId: string } | null>(null);
  const [fichaAluno, setFichaAluno] = useState<any>(null);
  // (Feedback dialog removed — fluxo migrado para /chamados)
  const [novoPlanoForm, setNovoPlanoForm] = useState({
    tipo: 'mensalidade_material' as 'mensalidade_material' | 'all_inclusive',
    valor_original: '', valor_bolsa: '', valor_material: '', parcelas_material: '1',
    valor_parcela_unica: '', parcelas: '6', dia_vencimento: '',
  });
  const { alunos, fetchAlunos, updateAluno, deleteAluno } = useAlunos();
  const { contratos, templates, updateContrato, deleteContrato } = useContratos();
  const { receitas, createReceita, updateReceita, deleteReceita } = useReceitas();
  const { planos } = usePlanosPrecos();
  const { cursos } = usePedCursos();
  const { turmas, turmaAlunos } = useTurmas();
  const { presencas, fetchPresencas } = usePresencas();
  const { reposicoes } = useReposicoes();
  const { user, escolaIds, isAdmin } = useAuth();
  const { escolas } = useEscolas();
  const queryClient = useQueryClient();
  const [alertaVencidosOpen, setAlertaVencidosOpen] = useState(false);
  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);

  // Fetch collaborators for witness selection
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores-testemunha', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return [];
      const { data, error } = await supabase
        .from('usuario_escolas')
        .select('user_id, profiles!inner(nome, email)')
        .in('escola_id', escolaIds);
      if (error) throw error;
      // Deduplicate by user_id
      const seen = new Set<string>();
      return (data || []).filter((d: any) => {
        if (seen.has(d.user_id)) return false;
        seen.add(d.user_id);
        return true;
      }).map((d: any) => ({ user_id: d.user_id, nome: d.profiles?.nome || d.profiles?.email || '' }));
    },
    enabled: !!escolaIds?.length,
  });

  const filteredAlunos = useMemo(() => filterByEscola(alunos), [alunos, filterByEscola]);

  useEffect(() => { fetchPresencas(); }, []);

  // Alunos ativos com contrato vencido há +30 dias (alerta visual, sem auto-finalização)
  const alunosContratoVencido = useMemo(() => {
    if (alunos.length === 0 || contratos.length === 0) return [];
    const hoje = new Date();
    return alunos.filter(a => {
      if (a.status !== 'ativo') return false;
      const contratoAtivo = contratos.find((c: any) => c.aluno_id === a.id && c.status === 'ativo');
      if (!contratoAtivo?.data_fim) return false;
      const dataFim = new Date(contratoAtivo.data_fim + 'T00:00:00');
      return differenceInDays(hoje, dataFim) > 30;
    });
  }, [alunos, contratos]);

  const handleFinalizarSelecionados = async () => {
    for (const aluno of alunosContratoVencido) {
      const contrato = contratos.find((c: any) => c.aluno_id === aluno.id && c.status === 'ativo');
      await updateAluno(aluno.id, { status: 'finalizado' });
      if (contrato) {
        await updateContrato.mutateAsync({ id: contrato.id, status: 'finalizado' });
      }
    }
    toast.success(`${alunosContratoVencido.length} aluno(s) finalizado(s)`);
    fetchAlunos();
    setAlertaVencidosOpen(false);
  };

  const filtered = useMemo(() => {
    let list = filteredAlunos;
    if (statusFilter !== 'todos') list = list.filter(a => a.status === statusFilter);
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(a => a.nome.toLowerCase().includes(s));
    }
    return list;
  }, [filteredAlunos, statusFilter, search]);

  const getContrato = (alunoId: string) => {
    const ativo = contratos.find((c: any) => c.aluno_id === alunoId && c.status === 'ativo');
    if (ativo) return ativo;
    return contratos.find((c: any) => c.aluno_id === alunoId);
  };
  const getCursoNome = (cursoId: string | null) => cursos.find(c => c.id === cursoId)?.nome || '—';
  const getPlanoNome = (planoId: string | null) => planos.find(p => p.id === planoId)?.nome || '—';
  const getAlunoReceitas = (alunoId: string) => receitas.filter((r: any) => r.aluno_id === alunoId);

  const statusLabels: Record<string, string> = {
    ativo: 'Ativo',
    trancado: 'Trancado',
    cancelado: 'Rescindido',
    finalizado: 'Finalizado',
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      ativo: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
      trancado: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
      cancelado: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
      finalizado: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
    };
    return <Badge className={map[status] || ''}>{statusLabels[status] || status}</Badge>;
  };

  const openEditContrato = (aluno: any) => {
    const contrato = getContrato(aluno.id);
    setSelectedAluno(aluno);
    setEditForm({
      nome: aluno.nome || '', cpf: aluno.cpf || '', rg: aluno.rg || '',
      email: aluno.email || '', telefone: aluno.telefone || '', endereco: aluno.endereco || '',
      nacionalidade: aluno.nacionalidade || '', profissao: aluno.profissao || '',
      estado_civil: aluno.estado_civil || '', genero: aluno.genero || 'Outro',
      data_nascimento: aluno.data_nascimento || '', curso_id: aluno.curso_id || '',
      data_ingresso: aluno.data_ingresso || '',
      responsavel_nome: aluno.responsavel_nome || '', responsavel_cpf: aluno.responsavel_cpf || '',
      responsavel_telefone: aluno.responsavel_telefone || '',
      plano_id: contrato?.plano_id || '', valor_mensalidade: contrato?.valor_mensalidade || 0,
      valor_material: contrato?.valor_material || 0, taxa_matricula: contrato?.taxa_matricula || 0,
      quantidade_parcelas: contrato?.quantidade_parcelas || 1,
      data_inicio: contrato?.data_inicio || '', data_fim: contrato?.data_fim || '',
      turma_id: contrato?.turma_id || '', template_id: contrato?.template_id || '',
      testemunha1_nome: contrato?.testemunha1_nome || '', testemunha1_cpf: contrato?.testemunha1_cpf || '',
      testemunha2_nome: contrato?.testemunha2_nome || '', testemunha2_cpf: contrato?.testemunha2_cpf || '',
      testemunha1_manual: false, testemunha2_manual: false,
    });
    setEditContratoOpen(true);
  };

  const openEditParcelas = (aluno: any) => {
    setSelectedAluno(aluno);
    const alunoRecs = getAlunoReceitas(aluno.id);
    const vals: Record<string, number> = {};
    const vencimentos: Record<string, string> = {};
    alunoRecs.forEach((r: any) => { vals[r.id] = r.valor; vencimentos[r.id] = r.data_vencimento; });
    setEditParcelaValor(vals);
    setEditParcelaVencimento(vencimentos);
    setEditParcelasOpen(true);
  };

  const editAlunoIdade = editForm.data_nascimento
    ? Math.floor((new Date().getTime() - new Date(editForm.data_nascimento + 'T00:00:00').getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    : null;

  const handleSaveContrato = async () => {
    if (!selectedAluno) return;
    const contrato = getContrato(selectedAluno.id);

    // Update aluno
    const { error: alunoError } = await updateAluno(selectedAluno.id, {
      nome: editForm.nome,
      cpf: editForm.cpf || null,
      rg: editForm.rg || null,
      email: editForm.email || null,
      telefone: editForm.telefone || null,
      endereco: editForm.endereco || null,
      nacionalidade: editForm.nacionalidade || null,
      profissao: editForm.profissao || null,
      estado_civil: editForm.estado_civil || null,
      genero: (editForm.genero || 'Outro') as any,
      data_nascimento: editForm.data_nascimento || null,
      curso_id: editForm.curso_id || null,
      data_ingresso: editForm.data_ingresso || undefined,
      responsavel_nome: editForm.responsavel_nome || null,
      responsavel_cpf: editForm.responsavel_cpf || null,
      responsavel_telefone: editForm.responsavel_telefone || null,
    });
    if (alunoError) {
      toast.error('Erro ao salvar dados do aluno. Tente novamente.');
      return;
    }

    // Handle "novo" plano creation
    let planoIdFinal = editForm.plano_id;
    if (editForm.plano_id === 'novo') {
      const nf = novoPlanoForm;
      const descontoCalc = (() => {
        const orig = Number(nf.valor_original);
        const bolsa = Number(nf.valor_bolsa);
        if (orig > 0 && bolsa > 0 && orig > bolsa) return Number(((1 - bolsa / orig) * 100).toFixed(0));
        return null;
      })();
      const novoPlanoData: any = {
        escola_id: selectedAluno.escola_id,
        nome: `Plano - ${selectedAluno.nome}`,
        tipo: nf.tipo,
        valor_mensalidade: nf.tipo === 'mensalidade_material' ? Number(nf.valor_bolsa) || null : null,
        valor_material: nf.tipo === 'mensalidade_material' ? Number(nf.valor_material) || null : null,
        valor_parcela_unica: nf.tipo === 'all_inclusive' ? Number(nf.valor_parcela_unica) || null : null,
        quantidade_parcelas: Number(nf.parcelas) || 1,
        valor_mensalidade_original: nf.tipo === 'mensalidade_material' ? Number(nf.valor_original) || null : null,
        valor_material_parcelas: nf.tipo === 'mensalidade_material' ? Number(nf.parcelas_material) || 1 : 1,
        dia_vencimento: Number(nf.dia_vencimento) || null,
        percentual_desconto: descontoCalc,
        ativo: true,
        aluno_id: selectedAluno.id,
      };
      const { data: inserted, error: planoErr } = await supabase.from('planos_precos').insert(novoPlanoData).select().single();
      if (planoErr) { toast.error('Erro ao criar plano: ' + planoErr.message); return; }
      planoIdFinal = inserted.id;

      // Update contrato values from the new plan
      const plano = inserted as any;
      const qtdParcelas = plano.quantidade_parcelas || 1;
      const valorMens = plano.tipo === 'all_inclusive' ? 0 : Number(plano.valor_mensalidade || 0);
      const valorMat = plano.tipo === 'all_inclusive' ? Number(plano.valor_parcela_unica || 0) : Number(plano.valor_material || 0);
      const dataInicio = editForm.data_inicio || format(new Date(), 'yyyy-MM-dd');
      const dataFim = format(addMonths(new Date(dataInicio + 'T12:00:00'), qtdParcelas), 'yyyy-MM-dd');

      if (contrato) {
        await updateContrato.mutateAsync({
          id: contrato.id,
          plano_id: planoIdFinal,
          valor_mensalidade: valorMens,
          valor_material: valorMat,
          taxa_matricula: editForm.taxa_matricula,
          quantidade_parcelas: qtdParcelas,
          data_inicio: dataInicio,
          data_fim: dataFim,
          turma_id: editForm.turma_id || null,
          template_id: editForm.template_id || null,
        });

        // Generate receitas for new plan
        const receitasToInsert: any[] = [];
        if (editForm.taxa_matricula > 0) {
          const dt = new Date(dataInicio + 'T12:00:00');
          receitasToInsert.push({
            escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
            tipo: 'taxa_matricula', valor: editForm.taxa_matricula,
            data_vencimento: dataInicio, pago: false, valor_pago: 0,
            mes_referencia: dt.getMonth() + 1, ano_referencia: dt.getFullYear(),
            total_parcelas: 1, parcela_atual: 1,
          });
        }
        if (plano.tipo === 'mensalidade_material' && Number(plano.valor_material || 0) > 0) {
          const matParcelas = Number(plano.valor_material_parcelas) || 1;
          const matValorParcela = Number(plano.valor_material) / matParcelas;
          const dtBase = new Date(dataInicio + 'T12:00:00');
          for (let i = 0; i < matParcelas; i++) {
            const venc = addMonths(dtBase, i);
            receitasToInsert.push({
              escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
              tipo: 'material', valor: matValorParcela,
              data_vencimento: format(venc, 'yyyy-MM-dd'), pago: false, valor_pago: 0,
              mes_referencia: venc.getMonth() + 1, ano_referencia: venc.getFullYear(),
              total_parcelas: matParcelas, parcela_atual: i + 1,
            });
          }
        }
        const valorParcela = plano.tipo === 'all_inclusive'
          ? Number(plano.valor_parcela_unica || 0)
          : Number(plano.valor_mensalidade || 0);
        if (valorParcela > 0) {
          const baseDate = new Date(dataInicio + 'T12:00:00');
          for (let i = 0; i < qtdParcelas; i++) {
            const vencimento = addMonths(baseDate, i);
            receitasToInsert.push({
              escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
              tipo: 'mensalidade', valor: valorParcela,
              data_vencimento: format(vencimento, 'yyyy-MM-dd'), pago: false, valor_pago: 0,
              mes_referencia: vencimento.getMonth() + 1, ano_referencia: vencimento.getFullYear(),
              total_parcelas: qtdParcelas, parcela_atual: i + 1,
            });
          }
        }
        for (const r of receitasToInsert) {
          try { await createReceita.mutateAsync(r); } catch (err) { console.error('Erro ao criar receita:', err); }
        }
        if (receitasToInsert.length > 0) {
          toast.success(`${receitasToInsert.length} parcela(s) gerada(s) com o novo plano!`);
        }
      }

      toast.success('Plano criado e contrato atualizado!');
      setEditContratoOpen(false);
      setNovoPlanoForm({ tipo: 'mensalidade_material', valor_original: '', valor_bolsa: '', valor_material: '', parcelas_material: '1', valor_parcela_unica: '', parcelas: '6', dia_vencimento: '' });
      fetchAlunos();
      return;
    }

    // Update contrato (existing plan flow)
    if (contrato) {
      const mensalidadeMudou = editForm.valor_mensalidade !== Number(contrato.valor_mensalidade);
      const materialMudou = editForm.valor_material !== Number(contrato.valor_material);

      try {
        await updateContrato.mutateAsync({
          id: contrato.id,
          plano_id: editForm.plano_id || null,
          valor_mensalidade: editForm.valor_mensalidade,
          valor_material: editForm.valor_material,
          taxa_matricula: editForm.taxa_matricula,
          quantidade_parcelas: editForm.quantidade_parcelas,
          data_inicio: editForm.data_inicio || undefined,
          data_fim: editForm.data_fim || null,
          turma_id: editForm.turma_id || null,
          template_id: editForm.template_id || null,
          testemunha1_nome: editForm.testemunha1_nome || null,
          testemunha1_cpf: editForm.testemunha1_cpf || null,
          testemunha2_nome: editForm.testemunha2_nome || null,
          testemunha2_cpf: editForm.testemunha2_cpf || null,
        });
      } catch (err) {
        toast.error('Erro ao salvar contrato. Tente novamente.');
        return;
      }

      // Propagar alteração de valores para receitas pendentes
      const alunoReceitas = getAlunoReceitas(selectedAluno.id);
      let parcelasAtualizadas = 0;

      if (mensalidadeMudou) {
        const pendentes = alunoReceitas.filter((r: any) => r.tipo === 'mensalidade' && !r.pago && !r.cancelado);
        for (const r of pendentes) {
          await updateReceita.mutateAsync({ id: r.id, valor: editForm.valor_mensalidade });
        }
        if (pendentes.length > 0) {
          await supabase.from('financeiro_historico').insert({
            tipo: 'receita',
            lancamento_id: contrato.id,
            escola_id: selectedAluno.escola_id,
            acao: 'renegociacao',
            valor: editForm.valor_mensalidade,
            observacoes: `Mensalidade alterada de R$ ${Number(contrato.valor_mensalidade).toFixed(2)} para R$ ${editForm.valor_mensalidade.toFixed(2)} — ${pendentes.length} parcelas atualizadas`,
            created_by: user?.id,
          } as any);
        }
        parcelasAtualizadas += pendentes.length;
      }

      if (materialMudou) {
        const pendentes = alunoReceitas.filter((r: any) => r.tipo === 'material' && !r.pago && !r.cancelado);
        for (const r of pendentes) {
          await updateReceita.mutateAsync({ id: r.id, valor: editForm.valor_material });
        }
        if (pendentes.length > 0) {
          await supabase.from('financeiro_historico').insert({
            tipo: 'receita',
            lancamento_id: contrato.id,
            escola_id: selectedAluno.escola_id,
            acao: 'renegociacao',
            valor: editForm.valor_material,
            observacoes: `Material alterado de R$ ${Number(contrato.valor_material).toFixed(2)} para R$ ${editForm.valor_material.toFixed(2)} — ${pendentes.length} parcelas atualizadas`,
            created_by: user?.id,
          } as any);
        }
        parcelasAtualizadas += pendentes.length;
      }

      if (parcelasAtualizadas > 0) {
        toast.success(`${parcelasAtualizadas} parcela(s) pendente(s) atualizada(s) com os novos valores`);
      }

      // Se o aluno não tem receitas, gerar automaticamente com base no contrato
      const hasMensalidades = alunoReceitas.some((r: any) => r.tipo === 'mensalidade' && !r.cancelado);
      const hasMaterial = alunoReceitas.some((r: any) => r.tipo === 'material' && !r.cancelado);
      const hasTaxa = alunoReceitas.some((r: any) => r.tipo === 'taxa_matricula' && !r.cancelado);

      if (!hasMensalidades || !hasMaterial || !hasTaxa) {
        const receitasToInsert: any[] = [];
        const dataInicio = editForm.data_inicio || format(new Date(), 'yyyy-MM-dd');
        const qtdParcelas = editForm.quantidade_parcelas || 1;

        if (!hasTaxa && editForm.taxa_matricula > 0) {
          const dt = new Date(dataInicio + 'T12:00:00');
          receitasToInsert.push({
            escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
            tipo: 'taxa_matricula', valor: editForm.taxa_matricula,
            data_vencimento: dataInicio, pago: false, valor_pago: 0,
            mes_referencia: dt.getMonth() + 1, ano_referencia: dt.getFullYear(),
            total_parcelas: 1, parcela_atual: 1,
          });
        }

        if (!hasMaterial && editForm.valor_material > 0) {
          // Buscar parcelas de material do plano selecionado
          const planoSelecionado = planos.find((p: any) => p.id === editForm.plano_id);
          const matParcelas = Number(planoSelecionado?.valor_material_parcelas) || 1;
          const matValorParcela = editForm.valor_material / matParcelas;
          const dtBase = new Date(dataInicio + 'T12:00:00');
          for (let i = 0; i < matParcelas; i++) {
            const venc = addMonths(dtBase, i);
            receitasToInsert.push({
              escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
              tipo: 'material', valor: matValorParcela,
              data_vencimento: format(venc, 'yyyy-MM-dd'), pago: false, valor_pago: 0,
              mes_referencia: venc.getMonth() + 1, ano_referencia: venc.getFullYear(),
              total_parcelas: matParcelas, parcela_atual: i + 1,
            });
          }
        }

        if (!hasMensalidades && editForm.valor_mensalidade > 0) {
          const baseDate = new Date(dataInicio + 'T12:00:00');
          for (let i = 0; i < qtdParcelas; i++) {
            const vencimento = addMonths(baseDate, i);
            receitasToInsert.push({
              escola_id: selectedAluno.escola_id, aluno_id: selectedAluno.id,
              tipo: 'mensalidade', valor: editForm.valor_mensalidade,
              data_vencimento: format(vencimento, 'yyyy-MM-dd'), pago: false, valor_pago: 0,
              mes_referencia: vencimento.getMonth() + 1, ano_referencia: vencimento.getFullYear(),
              total_parcelas: qtdParcelas, parcela_atual: i + 1,
            });
          }
        }

        if (receitasToInsert.length > 0) {
          for (const r of receitasToInsert) {
            try { await createReceita.mutateAsync(r); } catch (err) { console.error('Erro ao criar receita:', err); }
          }
          toast.success(`${receitasToInsert.length} parcela(s) gerada(s) automaticamente!`);
        }
      }
    }

    toast.success('Dados atualizados!');
    setEditContratoOpen(false);
    fetchAlunos();
  };

  const handleRescindir = async () => {
    if (!rescindirId) return;
    const contrato = getContrato(rescindirId);
    if (contrato) {
      await updateContrato.mutateAsync({ id: contrato.id, status: 'cancelado' });
    }
    await updateAluno(rescindirId, { status: 'cancelado', data_cancelamento: format(new Date(), 'yyyy-MM-dd') });
    // Delete pending receitas
    const pending = getAlunoReceitas(rescindirId).filter((r: any) => !r.pago);
    for (const r of pending) {
      await deleteReceita.mutateAsync(r.id);
    }
    toast.success('Contrato rescindido e parcelas pendentes removidas');
    setRescindirId(null);
  };

  const handleTrancar = async () => {
    if (!trancarId || !dataRetornoTranca) { toast.error('Selecione a data de retorno'); return; }
    await updateAluno(trancarId, {
      status: 'trancado',
      data_trancamento: format(new Date(), 'yyyy-MM-dd'),
      data_retorno_trancamento: dataRetornoTranca,
    });
    toast.success('Aluno trancado com sucesso');
    setTrancarId(null);
    setDataRetornoTranca('');
  };

  const handleExcluir = async () => {
    if (!excluirId) return;
    // Delete receitas first
    const recs = getAlunoReceitas(excluirId);
    for (const r of recs) { await deleteReceita.mutateAsync(r.id); }
    // Delete contratos
    const alunoContratos = contratos.filter((c: any) => c.aluno_id === excluirId);
    for (const c of alunoContratos) { await deleteContrato.mutateAsync(c.id); }
    // Delete aluno
    await deleteAluno(excluirId);
    toast.success('Aluno excluído');
    setExcluirId(null);
  };

  const handleTogglePago = async (receitaId: string, pago: boolean) => {
    await updateReceita.mutateAsync({
      id: receitaId,
      pago: !pago,
      data_pagamento: !pago ? format(new Date(), 'yyyy-MM-dd') : null,
    });
  };

  const handleSaveParcela = async (receitaId: string) => {
    const venc = editParcelaVencimento[receitaId];
    const original = receitas.find((r: any) => r.id === receitaId);
    const vencChanged = venc && venc !== original?.data_vencimento;

    // If date changed, ask user whether to reorganize
    if (vencChanged) {
      setReorganizarDialog({ receitaId });
      return;
    }

    // Only value changed — save directly
    const val = editParcelaValor[receitaId];
    if (val != null && val !== original?.valor) {
      await updateReceita.mutateAsync({ id: receitaId, valor: val });
      toast.success('Parcela atualizada');
    }
  };

  const handleSaveParcelaSingle = async (receitaId: string) => {
    const updates: any = { id: receitaId };
    const val = editParcelaValor[receitaId];
    const venc = editParcelaVencimento[receitaId];
    const original = receitas.find((r: any) => r.id === receitaId);
    if (val != null && val !== original?.valor) updates.valor = val;
    if (venc && venc !== original?.data_vencimento) updates.data_vencimento = venc;
    if (Object.keys(updates).length <= 1) return;
    await updateReceita.mutateAsync(updates);
    toast.success('Parcela atualizada');
    setReorganizarDialog(null);
  };

  const handleReorganizarTodas = async (receitaId: string) => {
    const original = receitas.find((r: any) => r.id === receitaId);
    if (!original) return;
    const novaData = editParcelaVencimento[receitaId];
    const val = editParcelaValor[receitaId];
    if (!novaData || novaData === original.data_vencimento) return;

    const diffDias = differenceInDays(parseISO(novaData), parseISO(original.data_vencimento));
    if (diffDias === 0) return;

    // Update the edited parcela itself (value + date)
    const updates: any = { id: receitaId, data_vencimento: novaData };
    if (val != null && val !== original.valor) updates.valor = val;
    await updateReceita.mutateAsync(updates);

    // Find future unpaid parcelas of same aluno & tipo
    const futuras = receitas.filter((r: any) =>
      r.id !== receitaId &&
      r.aluno_id === original.aluno_id &&
      r.tipo === original.tipo &&
      !r.pago &&
      !r.cancelado &&
      r.data_vencimento > original.data_vencimento
    );

    for (const p of futuras) {
      const novoVenc = format(addDays(parseISO(p.data_vencimento), diffDias), 'yyyy-MM-dd');
      await updateReceita.mutateAsync({ id: p.id, data_vencimento: novoVenc });
      // Update local edit state so UI reflects changes
      setEditParcelaVencimento(v => ({ ...v, [p.id]: novoVenc }));
    }

    toast.success(`${futuras.length + 1} parcela(s) reorganizada(s)`);
    setReorganizarDialog(null);
  };

  const handleDeleteParcela = async (receitaId: string) => {
    await deleteReceita.mutateAsync(receitaId);
    toast.success('Parcela removida');
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold text-foreground">Alunos</h1>
          <div className="flex gap-3 items-center flex-wrap">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            { value: 'todos' as StatusFilter, label: 'Todos', count: filteredAlunos.length },
            { value: 'ativo' as StatusFilter, label: 'Ativos', count: filteredAlunos.filter(a => a.status === 'ativo').length },
            { value: 'trancado' as StatusFilter, label: 'Trancados', count: filteredAlunos.filter(a => a.status === 'trancado').length },
            { value: 'cancelado' as StatusFilter, label: 'Rescindidos', count: filteredAlunos.filter(a => a.status === 'cancelado').length },
            { value: 'finalizado' as StatusFilter, label: 'Finalizados', count: filteredAlunos.filter(a => a.status === 'finalizado').length },
          ]).map(tab => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`
                relative px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-300 
                backdrop-blur-xl border
                ${statusFilter === tab.value
                  ? 'bg-primary/20 border-primary/40 text-primary shadow-[0_0_20px_hsl(var(--primary)/0.15),inset_0_1px_0_hsl(var(--primary)/0.2)] scale-105'
                  : 'bg-background/40 border-border/30 text-muted-foreground hover:bg-background/60 hover:border-border/50 hover:scale-[1.02]'
                }
              `}
            >
              <span className="relative z-10">{tab.label} ({tab.count})</span>
              {statusFilter === tab.value && (
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-primary/10 to-transparent pointer-events-none" />
              )}
            </button>
          ))}
        </div>

        {alunosContratoVencido.length > 0 && (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-amber-600 dark:text-amber-400 font-semibold">⚠️ {alunosContratoVencido.length} aluno(s) com contrato vencido há +30 dias</span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setAlertaVencidosOpen(true)}>
                  Ver lista
                </Button>
                <Button variant="default" size="sm" onClick={handleFinalizarSelecionados}>
                  Finalizar todos
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <AlertDialog open={alertaVencidosOpen} onOpenChange={setAlertaVencidosOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Alunos com contrato vencido</AlertDialogTitle>
              <AlertDialogDescription>
                Os seguintes alunos estão com contrato vencido há mais de 30 dias:
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="max-h-60 overflow-y-auto space-y-1 text-sm">
              {alunosContratoVencido.map(a => {
                const c = contratos.find((c: any) => c.aluno_id === a.id && c.status === 'ativo');
                return (
                  <div key={a.id} className="flex justify-between py-1 border-b border-border/30">
                    <span>{a.nome}</span>
                    <span className="text-muted-foreground">{c?.data_fim ? format(new Date(c.data_fim + 'T00:00:00'), 'dd/MM/yyyy') : '—'}</span>
                  </div>
                );
              })}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Fechar</AlertDialogCancel>
              <AlertDialogAction onClick={handleFinalizarSelecionados}>
                Finalizar todos ({alunosContratoVencido.length})
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AniversariantesCard alunos={alunos} equipe={[]} />

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead>Ingresso</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      Nenhum aluno encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map(aluno => {
                    const contrato = getContrato(aluno.id);
                    return (
                      <TableRow key={aluno.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setFichaAluno(aluno)}>
                        <TableCell className="font-medium">
                          <div>{aluno.nome}</div>
                          {aluno.status === 'trancado' && (aluno as any).data_retorno_trancamento && (
                            <span className="text-xs text-muted-foreground">
                              Retorno: {format(new Date((aluno as any).data_retorno_trancamento + 'T00:00:00'), 'dd/MM/yyyy')}
                              {' '}({differenceInDays(new Date((aluno as any).data_retorno_trancamento + 'T00:00:00'), new Date())} dias)
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{statusBadge(aluno.status)}</TableCell>
                        <TableCell>{getCursoNome(aluno.curso_id)}</TableCell>
                        <TableCell>{(() => { try { return format(new Date(aluno.data_ingresso + 'T00:00:00'), 'dd/MM/yyyy'); } catch { return aluno.data_ingresso; } })()}</TableCell>
                        <TableCell>{contrato ? getPlanoNome(contrato.plano_id) : '—'}</TableCell>
                        <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" title="Editar Contrato" onClick={() => openEditContrato(aluno)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Parcelas" onClick={() => openEditParcelas(aluno)}>
                              <DollarSign className="h-4 w-4" />
                            </Button>
                            {aluno.status === 'ativo' && (
                              <>
                                <Button variant="ghost" size="icon" title="Trancar Aluno" onClick={() => setTrancarId(aluno.id)}>
                                  <PauseCircle className="h-4 w-4 text-yellow-500" />
                                </Button>
                                <Button variant="ghost" size="icon" title="Rescindir Contrato" onClick={() => setRescindirId(aluno.id)}>
                                  <XCircle className="h-4 w-4 text-orange-500" />
                                </Button>
                              </>
                            )}
                            <Button variant="ghost" size="icon" title="Excluir Aluno" onClick={() => setExcluirId(aluno.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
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

      {/* Dialog Editar Aluno + Contrato */}
      <Dialog open={editContratoOpen} onOpenChange={setEditContratoOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar — {selectedAluno?.nome}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Dados do Aluno */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">Dados do Aluno</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label>Nome Completo</Label>
                  <Input value={editForm.nome} onChange={e => setEditForm(f => ({ ...f, nome: e.target.value }))} />
                </div>
                <div>
                  <Label>CPF</Label>
                  <Input value={editForm.cpf} onChange={e => setEditForm(f => ({ ...f, cpf: e.target.value }))} />
                </div>
                <div>
                  <Label>RG</Label>
                  <Input value={editForm.rg} onChange={e => setEditForm(f => ({ ...f, rg: e.target.value }))} />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <div>
                  <Label>Telefone</Label>
                  <Input value={editForm.telefone} onChange={e => setEditForm(f => ({ ...f, telefone: e.target.value }))} />
                </div>
                <div className="col-span-2">
                  <Label>Endereço</Label>
                  <Input value={editForm.endereco} onChange={e => setEditForm(f => ({ ...f, endereco: e.target.value }))} />
                </div>
                <div>
                  <Label>Nacionalidade</Label>
                  <Input value={editForm.nacionalidade} placeholder="Brasileiro(a)" onChange={e => setEditForm(f => ({ ...f, nacionalidade: e.target.value }))} />
                </div>
                <div>
                  <Label>Profissão</Label>
                  <Input value={editForm.profissao} onChange={e => setEditForm(f => ({ ...f, profissao: e.target.value }))} />
                </div>
                <div>
                  <Label>Estado Civil</Label>
                  <Select value={editForm.estado_civil || '__none__'} onValueChange={v => setEditForm(f => ({ ...f, estado_civil: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Selecione</SelectItem>
                      <SelectItem value="Solteiro(a)">Solteiro(a)</SelectItem>
                      <SelectItem value="Casado(a)">Casado(a)</SelectItem>
                      <SelectItem value="Divorciado(a)">Divorciado(a)</SelectItem>
                      <SelectItem value="Viúvo(a)">Viúvo(a)</SelectItem>
                      <SelectItem value="União Estável">União Estável</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Gênero</Label>
                  <Select value={editForm.genero || '__none__'} onValueChange={v => setEditForm(f => ({ ...f, genero: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Masculino</SelectItem>
                      <SelectItem value="F">Feminino</SelectItem>
                      <SelectItem value="Outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Data de Nascimento</Label>
                  <Input type="date" value={editForm.data_nascimento} onChange={e => setEditForm(f => ({ ...f, data_nascimento: e.target.value }))} />
                </div>
                <div>
                  <Label>Curso</Label>
                  <Select value={editForm.curso_id || '__none__'} onValueChange={v => setEditForm(f => ({ ...f, curso_id: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhum</SelectItem>
                      {cursos.filter(c => c.ativo).map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Data do Contrato</Label>
                  <Input type="date" value={editForm.data_ingresso} onChange={e => setEditForm(f => ({ ...f, data_ingresso: e.target.value }))} />
                </div>
              </div>
            </div>

            {/* Responsável / Responsável Financeiro */}
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3">Responsável / Responsável Financeiro</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label>Nome do Responsável</Label>
                    <Input value={editForm.responsavel_nome} onChange={e => setEditForm(f => ({ ...f, responsavel_nome: e.target.value }))} />
                  </div>
                  <div>
                    <Label>CPF do Responsável</Label>
                    <Input value={editForm.responsavel_cpf} onChange={e => setEditForm(f => ({ ...f, responsavel_cpf: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Telefone do Responsável</Label>
                    <Input value={editForm.responsavel_telefone} onChange={e => setEditForm(f => ({ ...f, responsavel_telefone: e.target.value }))} />
                  </div>
                </div>
              </div>

            {/* Contrato */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">Contrato</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label>Plano</Label>
                  <Select value={editForm.plano_id || '__none__'} onValueChange={v => {
                    if (v === '__none__') { setEditForm(f => ({ ...f, plano_id: '' })); return; }
                    if (v === 'novo') {
                      setEditForm(f => ({ ...f, plano_id: 'novo' }));
                      setNovoPlanoForm({ tipo: 'mensalidade_material', valor_original: '', valor_bolsa: '', valor_material: '', parcelas_material: '1', valor_parcela_unica: '', parcelas: '6', dia_vencimento: '' });
                      return;
                    }
                    const plano = planos.find(p => p.id === v);
                    if (plano) {
                      setEditForm(f => ({
                        ...f,
                        plano_id: v,
                        valor_mensalidade: plano.valor_mensalidade || plano.valor_parcela_unica || 0,
                        valor_material: plano.valor_material || 0,
                        quantidade_parcelas: plano.quantidade_parcelas,
                      }));
                    }
                  }}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhum</SelectItem>
                      {planos.filter(p => p.ativo).map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                      <SelectItem value="novo" className="font-bold text-primary">+ Criar novo plano para o aluno</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {editForm.plano_id === 'novo' && (
                  <div className="col-span-2 rounded-lg border border-dashed border-primary/40 bg-muted/30 p-4 space-y-3">
                    <p className="text-sm font-medium text-primary">Novo plano exclusivo para este aluno</p>
                    <div>
                      <Label>Tipo</Label>
                      <Select value={novoPlanoForm.tipo} onValueChange={(v: any) => setNovoPlanoForm(f => ({ ...f, tipo: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mensalidade_material">Mensalidade + Material</SelectItem>
                          <SelectItem value="all_inclusive">All Inclusive</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {novoPlanoForm.tipo === 'mensalidade_material' ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div><Label>Valor Original</Label><Input type="number" value={novoPlanoForm.valor_original} onChange={e => setNovoPlanoForm(f => ({ ...f, valor_original: e.target.value }))} placeholder="0.00" /></div>
                          <div><Label>Valor com Bolsa</Label><Input type="number" value={novoPlanoForm.valor_bolsa} onChange={e => setNovoPlanoForm(f => ({ ...f, valor_bolsa: e.target.value }))} placeholder="0.00" /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div><Label>Valor Material</Label><Input type="number" value={novoPlanoForm.valor_material} onChange={e => setNovoPlanoForm(f => ({ ...f, valor_material: e.target.value }))} placeholder="0.00" /></div>
                          <div><Label>Parcelas Material</Label><Input type="number" value={novoPlanoForm.parcelas_material} onChange={e => setNovoPlanoForm(f => ({ ...f, parcelas_material: e.target.value }))} min="1" /></div>
                        </div>
                      </>
                    ) : (
                      <div><Label>Valor Parcela Única</Label><Input type="number" value={novoPlanoForm.valor_parcela_unica} onChange={e => setNovoPlanoForm(f => ({ ...f, valor_parcela_unica: e.target.value }))} placeholder="0.00" /></div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Qtd Parcelas</Label><Input type="number" value={novoPlanoForm.parcelas} onChange={e => setNovoPlanoForm(f => ({ ...f, parcelas: e.target.value }))} min="1" /></div>
                      <div><Label>Dia Vencimento</Label><Input type="number" value={novoPlanoForm.dia_vencimento} onChange={e => setNovoPlanoForm(f => ({ ...f, dia_vencimento: e.target.value }))} min="1" max="31" placeholder="Ex: 10" /></div>
                    </div>
                  </div>
                )}
                <div>
                  <Label>Mensalidade (R$)</Label>
                  <Input type="number" value={editForm.valor_mensalidade} onChange={e => setEditForm(f => ({ ...f, valor_mensalidade: +e.target.value }))} />
                </div>
                <div>
                  <Label>Material (R$)</Label>
                  <Input type="number" value={editForm.valor_material} onChange={e => setEditForm(f => ({ ...f, valor_material: +e.target.value }))} />
                </div>
                <div>
                  <Label>Taxa de Matrícula (R$)</Label>
                  <Input type="number" value={editForm.taxa_matricula} onChange={e => setEditForm(f => ({ ...f, taxa_matricula: +e.target.value }))} />
                </div>
                <div>
                  <Label>Parcelas</Label>
                  <Input type="number" min={1} value={editForm.quantidade_parcelas} onChange={e => setEditForm(f => ({ ...f, quantidade_parcelas: +e.target.value }))} />
                </div>
                <div>
                  <Label>Data Início</Label>
                  <Input type="date" value={editForm.data_inicio} onChange={e => setEditForm(f => ({ ...f, data_inicio: e.target.value }))} />
                </div>
                <div>
                  <Label>Data Fim</Label>
                  <Input type="date" value={editForm.data_fim} onChange={e => setEditForm(f => ({ ...f, data_fim: e.target.value }))} />
                </div>
                <div>
                  <Label>Turma</Label>
                  <Select value={editForm.turma_id || '__none__'} onValueChange={v => setEditForm(f => ({ ...f, turma_id: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhuma</SelectItem>
                      {turmas.map(t => (
                        <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Modelo de Contrato</Label>
                  <Select value={editForm.template_id || '__none__'} onValueChange={v => setEditForm(f => ({ ...f, template_id: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhum</SelectItem>
                      {templates.filter((t: any) => t.ativo).map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Testemunhas */}
              <div className="space-y-3 pt-2">
                <h3 className="text-sm font-semibold text-foreground border-b pb-1">Testemunhas do Contrato</h3>
                <div className="grid grid-cols-2 gap-4">
                  {/* Testemunha 1 - lado contratante */}
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Testemunha 1 (Contratante)</Label>
                    {!editForm.testemunha1_manual ? (
                      <>
                        <Select
                          value={editForm.testemunha1_nome ? colaboradores.find((c: any) => c.nome === editForm.testemunha1_nome)?.user_id || '__manual__' : '__none__'}
                          onValueChange={v => {
                            if (v === '__manual__') {
                              setEditForm(f => ({ ...f, testemunha1_manual: true, testemunha1_nome: '', testemunha1_cpf: '' }));
                            } else if (v === '__none__') {
                              setEditForm(f => ({ ...f, testemunha1_nome: '', testemunha1_cpf: '' }));
                            } else {
                              const col = colaboradores.find((c: any) => c.user_id === v);
                              setEditForm(f => ({ ...f, testemunha1_nome: col?.nome || '', testemunha1_cpf: '' }));
                            }
                          }}
                        >
                          <SelectTrigger><SelectValue placeholder="Selecionar colaborador" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Nenhum</SelectItem>
                            {colaboradores.map((c: any) => (
                              <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
                            ))}
                            <SelectItem value="__manual__">✏️ Cadastrar manualmente</SelectItem>
                          </SelectContent>
                        </Select>
                        {editForm.testemunha1_nome && (
                          <div><Label className="text-xs">CPF</Label><Input placeholder="CPF da testemunha" value={editForm.testemunha1_cpf} onChange={e => setEditForm(f => ({ ...f, testemunha1_cpf: e.target.value }))} /></div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-2">
                        <div><Label className="text-xs">Nome</Label><Input value={editForm.testemunha1_nome} onChange={e => setEditForm(f => ({ ...f, testemunha1_nome: e.target.value }))} /></div>
                        <div><Label className="text-xs">CPF</Label><Input value={editForm.testemunha1_cpf} onChange={e => setEditForm(f => ({ ...f, testemunha1_cpf: e.target.value }))} /></div>
                        <Button type="button" variant="link" size="sm" className="p-0 h-auto text-xs" onClick={() => setEditForm(f => ({ ...f, testemunha1_manual: false, testemunha1_nome: '', testemunha1_cpf: '' }))}>← Selecionar da lista</Button>
                      </div>
                    )}
                  </div>

                  {/* Testemunha 2 - lado escola */}
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Testemunha 2 (Escola)</Label>
                    {!editForm.testemunha2_manual ? (
                      <>
                        <Select
                          value={editForm.testemunha2_nome ? colaboradores.find((c: any) => c.nome === editForm.testemunha2_nome)?.user_id || '__manual__' : '__none__'}
                          onValueChange={v => {
                            if (v === '__manual__') {
                              setEditForm(f => ({ ...f, testemunha2_manual: true, testemunha2_nome: '', testemunha2_cpf: '' }));
                            } else if (v === '__none__') {
                              setEditForm(f => ({ ...f, testemunha2_nome: '', testemunha2_cpf: '' }));
                            } else {
                              const col = colaboradores.find((c: any) => c.user_id === v);
                              setEditForm(f => ({ ...f, testemunha2_nome: col?.nome || '', testemunha2_cpf: '' }));
                            }
                          }}
                        >
                          <SelectTrigger><SelectValue placeholder="Selecionar colaborador" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Nenhum</SelectItem>
                            {colaboradores.map((c: any) => (
                              <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
                            ))}
                            <SelectItem value="__manual__">✏️ Cadastrar manualmente</SelectItem>
                          </SelectContent>
                        </Select>
                        {editForm.testemunha2_nome && (
                          <div><Label className="text-xs">CPF</Label><Input placeholder="CPF da testemunha" value={editForm.testemunha2_cpf} onChange={e => setEditForm(f => ({ ...f, testemunha2_cpf: e.target.value }))} /></div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-2">
                        <div><Label className="text-xs">Nome</Label><Input value={editForm.testemunha2_nome} onChange={e => setEditForm(f => ({ ...f, testemunha2_nome: e.target.value }))} /></div>
                        <div><Label className="text-xs">CPF</Label><Input value={editForm.testemunha2_cpf} onChange={e => setEditForm(f => ({ ...f, testemunha2_cpf: e.target.value }))} /></div>
                        <Button type="button" variant="link" size="sm" className="p-0 h-auto text-xs" onClick={() => setEditForm(f => ({ ...f, testemunha2_manual: false, testemunha2_nome: '', testemunha2_cpf: '' }))}>← Selecionar da lista</Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditContratoOpen(false)}>Cancelar</Button>
            <Button onClick={handleSaveContrato}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Editar Parcelas */}
      <Dialog open={editParcelasOpen} onOpenChange={setEditParcelasOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Financeiro — {selectedAluno?.nome}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto space-y-4">
            {selectedAluno && (() => {
              const all = getAlunoReceitas(selectedAluno.id).sort((a: any, b: any) => new Date(a.data_vencimento).getTime() - new Date(b.data_vencimento).getTime());
              const mensalidades = all.filter((r: any) => r.tipo === 'mensalidade');
              const materiais = all.filter((r: any) => r.tipo === 'material');
              const taxas = all.filter((r: any) => r.tipo === 'taxa_matricula');
              const outros = all.filter((r: any) => !['mensalidade', 'material', 'taxa_matricula'].includes(r.tipo));

              const renderSection = (title: string, items: any[], colorClass: string) => items.length === 0 ? null : (
                <div>
                  <p className={`text-sm font-semibold mb-2 ${colorClass}`}>{title} ({items.length})</p>
                  <div className="space-y-2">
                    {items.map((r: any) => (
                      <div key={r.id} className="flex items-center gap-2 rounded-lg border p-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium">
                              {r.tipo === 'mensalidade' && r.parcela_atual && r.total_parcelas ? `${r.parcela_atual}/${r.total_parcelas}` : format(new Date(r.data_vencimento), 'MM/yyyy')}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Input
                              type="date"
                              className="h-7 w-32 text-xs"
                              value={editParcelaVencimento[r.id] ?? r.data_vencimento}
                              onChange={e => setEditParcelaVencimento(v => ({ ...v, [r.id]: e.target.value }))}
                            />
                            <Input
                              type="number"
                              className="h-7 w-24 text-xs"
                              value={editParcelaValor[r.id] ?? r.valor}
                              onChange={e => setEditParcelaValor(v => ({ ...v, [r.id]: +e.target.value }))}
                            />
                            {((editParcelaValor[r.id] != null && editParcelaValor[r.id] !== r.valor) ||
                              (editParcelaVencimento[r.id] != null && editParcelaVencimento[r.id] !== r.data_vencimento)) && (
                              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleSaveParcela(r.id)}>Salvar</Button>
                            )}
                          </div>
                        </div>
                        <Badge className={r.pago ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}>
                          {r.pago ? 'Pago' : 'Pendente'}
                        </Badge>
                        <Button variant="ghost" size="icon" className="h-7 w-7" title={r.pago ? 'Desfazer pagamento' : 'Marcar como pago'} onClick={() => handleTogglePago(r.id, r.pago)}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Excluir parcela" onClick={() => handleDeleteParcela(r.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              );

              return (
                <>
                  {renderSection('📘 Parcelas (Mensalidades)', mensalidades, 'text-blue-700 dark:text-blue-400')}
                  {renderSection('📦 Material Didático', materiais, 'text-purple-700 dark:text-purple-400')}
                  {renderSection('🏷️ Taxa de Matrícula', taxas, 'text-orange-700 dark:text-orange-400')}
                  {renderSection('📋 Outros', outros, 'text-muted-foreground')}
                  {all.length === 0 && <p className="text-muted-foreground text-sm text-center py-4">Nenhum lançamento encontrado</p>}
                </>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Reorganizar Parcelas */}
      <AlertDialog open={!!reorganizarDialog} onOpenChange={() => setReorganizarDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Alterar vencimento</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja alterar somente esta parcela ou reorganizar todas as parcelas futuras com o mesmo deslocamento de dias?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-secondary text-secondary-foreground hover:bg-secondary/80" onClick={() => reorganizarDialog && handleSaveParcelaSingle(reorganizarDialog.receitaId)}>
              Somente esta parcela
            </AlertDialogAction>
            <AlertDialogAction onClick={() => reorganizarDialog && handleReorganizarTodas(reorganizarDialog.receitaId)}>
              Reorganizar todas a partir desta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rescindir Contrato */}
      <AlertDialog open={!!rescindirId} onOpenChange={() => setRescindirId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rescindir Contrato</AlertDialogTitle>
            <AlertDialogDescription>
              Isso irá cancelar o contrato do aluno, alterar o status para cancelado e remover todas as parcelas pendentes. Deseja continuar?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRescindir} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Rescindir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excluir Aluno */}
      <AlertDialog open={!!excluirId} onOpenChange={() => setExcluirId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Aluno</AlertDialogTitle>
            <AlertDialogDescription>
              Isso irá excluir permanentemente o aluno, seus contratos e todas as parcelas associadas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleExcluir} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Trancar Aluno */}
      <Dialog open={!!trancarId} onOpenChange={() => { setTrancarId(null); setDataRetornoTranca(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trancar Aluno</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Selecione a data prevista de retorno do aluno. Durante o trancamento, o aluno ficará inativo mas manterá seu contrato.
            </p>
            <div>
              <Label>Data de Retorno</Label>
              <Input
                type="date"
                value={dataRetornoTranca}
                onChange={e => setDataRetornoTranca(e.target.value)}
                min={format(new Date(), 'yyyy-MM-dd')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setTrancarId(null); setDataRetornoTranca(''); }}>Cancelar</Button>
            <Button onClick={handleTrancar} disabled={!dataRetornoTranca}>Confirmar Trancamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlunoFichaDialog
        open={!!fichaAluno}
        onOpenChange={() => setFichaAluno(null)}
        aluno={fichaAluno}
        contratos={contratos}
        receitas={receitas}
        turmas={turmas}
        turmaAlunos={turmaAlunos}
        presencas={presencas}
        reposicoes={reposicoes}
        cursos={cursos}
        planos={planos}
        escolas={escolas}
        templates={templates}
        updateReceita={updateReceita}
        user={user}
      />

      {/* Lançar Feedback removido — fluxo migrado para /chamados */}
    </AdministrativoLayout>
  );
}
