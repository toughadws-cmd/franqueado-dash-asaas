import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { User, DollarSign, History, BookOpen, RotateCcw, FileText, Download, MessageSquare, Paperclip, Upload, ExternalLink, Pencil, ChevronDown, Package, Tag, Loader2, Calendar, GraduationCap } from 'lucide-react';
import { ProximosMateriaisSection } from './ProximosMateriaisSection';
import { generateContratoPdf } from '@/lib/contratoPdfExport';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { EditarLancamentoDialog } from '@/components/financeiro/EditarLancamentoDialog';

interface AlunoFichaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aluno: any;
  contratos: any[];
  receitas: any[];
  turmas: any[];
  turmaAlunos: any[];
  presencas: any[];
  reposicoes: any[];
  cursos: any[];
  planos: any[];
  escolas?: any[];
  templates?: any[];
  updateReceita?: any;
  user?: any;
}

const statusLabels: Record<string, string> = {
  ativo: 'Ativo',
  trancado: 'Trancado',
  cancelado: 'Rescindido',
  finalizado: 'Finalizado',
};

const statusColors: Record<string, string> = {
  ativo: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  trancado: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  cancelado: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  finalizado: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

const formatDate = (d: string | null) => {
  if (!d) return '—';
  return format(new Date(d + 'T00:00:00'), 'dd/MM/yyyy');
};

const formatCurrency = (v: number | null) => {
  if (v == null) return '—';
  return `R$ ${Number(v).toFixed(2).replace('.', ',')}`;
};

function FinSubcard({ icon, label, info, valor, color, active, onClick }: {
  icon: React.ReactNode; label: string; info: string; valor: string;
  color: 'blue' | 'purple' | 'orange'; active: boolean; onClick: () => void;
}) {
  const bgMap = { blue: 'bg-blue-50 dark:bg-blue-950/30', purple: 'bg-purple-50 dark:bg-purple-950/30', orange: 'bg-orange-50 dark:bg-orange-950/30' };
  const borderMap = { blue: 'border-blue-300 dark:border-blue-700', purple: 'border-purple-300 dark:border-purple-700', orange: 'border-orange-300 dark:border-orange-700' };
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border p-2.5 text-left transition-all hover:shadow-sm ${active ? `${bgMap[color]} ${borderMap[color]}` : 'bg-card border-border'}`}
    >
      <div className="flex items-center gap-1.5 mb-1">{icon}<span className="text-xs font-semibold text-foreground">{label}</span></div>
      <p className="text-xs text-muted-foreground">{info}</p>
      <p className="text-sm font-medium text-foreground">{valor}</p>
    </button>
  );
}

function EntregasLivroHistorico({ alunoId }: { alunoId: string }) {
  const { data: entregas = [] } = useQuery({
    queryKey: ['entregas_livro_aluno', alunoId],
    queryFn: async () => {
      const { data } = await supabase.from('entregas_livro').select('*').eq('aluno_id', alunoId).order('created_at', { ascending: false });
      return data || [];
    },
    enabled: !!alunoId,
  });
  if (entregas.length === 0) return null;
  return (
    <Card>
      <CardContent className="pt-4 space-y-0">
        <p className="text-sm font-semibold text-foreground mb-2">📚 Livros Entregues</p>
        {entregas.map((e: any) => (
          <div key={e.id} className="flex justify-between py-1.5 border-b border-border/40 last:border-0">
            <span className="text-sm text-muted-foreground">{e.livro_nome}</span>
            <div className="flex items-center gap-2 text-sm">
              <span>{formatCurrency(e.valor_pago)}</span>
              <Badge className={e.entregue ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'}>
                {e.entregue ? `Entregue ${e.data_entrega ? formatDate(e.data_entrega) : ''}` : 'Pendente'}
              </Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function AlunoFichaDialog({
  open, onOpenChange, aluno, contratos, receitas, turmas, turmaAlunos, presencas, reposicoes, cursos, planos, escolas = [], templates = [], updateReceita, user,
}: AlunoFichaDialogProps) {
  const queryClient = useQueryClient();

  // Fetch feedbacks (administrativo)
  const { data: alunoFeedbacks = [] } = useQuery({
    queryKey: ['feedback-administrativo-aluno', aluno?.id],
    queryFn: async () => {
      if (!aluno?.id) return [];
      const { data, error } = await supabase
        .from('feedback_administrativo')
        .select('*')
        .eq('aluno_id', aluno.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id,
  });

  // Fetch feedbacks (pedagógico)
  const { data: feedbacksPedagogico = [] } = useQuery({
    queryKey: ['feedback-pedagogico-aluno', aluno?.id],
    queryFn: async () => {
      if (!aluno?.id) return [];
      const { data, error } = await supabase
        .from('feedback_pedagogico')
        .select('*')
        .eq('aluno_id', aluno.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id,
  });

  // Fetch documentos
  const { data: alunoDocumentos = [] } = useQuery({
    queryKey: ['aluno-documentos', aluno?.id],
    queryFn: async () => {
      if (!aluno?.id) return [];
      const { data, error } = await supabase
        .from('aluno_documentos')
        .select('*')
        .eq('aluno_id', aluno.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id,
  });

  // Fetch provas (notas)
  const { data: alunoProvas = [] } = useQuery({
    queryKey: ['aluno-provas', aluno?.id],
    queryFn: async () => {
      if (!aluno?.id) return [];
      const { data, error } = await supabase
        .from('provas_pendentes')
        .select('*')
        .eq('aluno_id', aluno.id)
        .eq('corrigido', true)
        .order('corrigido_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id,
  });

  // Fetch feedbacks de aula
  const { data: alunoAulaFeedbacks = [] } = useQuery({
    queryKey: ['aluno-aula-feedback', aluno?.id],
    queryFn: async () => {
      if (!aluno?.id) return [];
      const { data, error } = await supabase
        .from('turma_aula_feedback')
        .select('*')
        .eq('aluno_id', aluno.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id,
  });

  // turma ids do aluno (para queries deps)
  const alunoTurmaIdsAll = (turmaAlunos || []).filter((ta: any) => ta.aluno_id === aluno?.id).map((ta: any) => ta.turma_id);

  // Fetch turma_aulas
  const { data: alunoTurmaAulas = [] } = useQuery({
    queryKey: ['aluno-turma-aulas', aluno?.id, alunoTurmaIdsAll.join(',')],
    queryFn: async () => {
      if (!aluno?.id || alunoTurmaIdsAll.length === 0) return [];
      const { data, error } = await supabase
        .from('turma_aulas')
        .select('*')
        .in('turma_id', alunoTurmaIdsAll)
        .order('data_prevista', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!aluno?.id && alunoTurmaIdsAll.length > 0,
  });

  // Fetch livros (módulos)
  const { data: livrosAll = [] } = useQuery({
    queryKey: ['ped-livros-all'],
    queryFn: async () => {
      const { data } = await supabase.from('ped_livros').select('id, nome');
      return data || [];
    },
  });

  // Fetch profiles dos professores e autores
  const professorIds = Array.from(new Set([
    ...((turmas || []).filter((t: any) => alunoTurmaIdsAll.includes(t.id)).map((t: any) => t.professor_id).filter(Boolean)),
    ...alunoTurmaAulas.map((a: any) => a.professor_override_id).filter(Boolean),
    ...alunoAulaFeedbacks.map((f: any) => f.created_by).filter(Boolean),
  ])) as string[];
  const { data: profilesMap = {} } = useQuery({
    queryKey: ['profiles-map-aluno', professorIds.sort().join(',')],
    queryFn: async () => {
      if (professorIds.length === 0) return {};
      const { data } = await supabase.from('profiles').select('user_id, nome').in('user_id', professorIds);
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => { map[p.user_id] = p.nome; });
      return map;
    },
    enabled: professorIds.length > 0,
  });

  const [uploading, setUploading] = useState(false);
  const [editingReceita, setEditingReceita] = useState<any>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [finSection, setFinSection] = useState<string | null>(null);

  if (!aluno) return null;

  const handleSaveReceitaIndividual = async (data: any) => {
    if (!updateReceita) return;
    setEditSaving(true);
    try {
      const oldValor = editingReceita?.valor;
      await updateReceita.mutateAsync({ id: data.id, valor: data.valor, observacoes: data.observacoes });
      if (oldValor !== data.valor) {
        await supabase.from('financeiro_historico').insert({
          tipo: 'receita',
          lancamento_id: data.id,
          escola_id: aluno.escola_id,
          acao: 'renegociacao',
          valor: data.valor,
          observacoes: `Valor individual alterado de R$ ${Number(oldValor).toFixed(2).replace('.', ',')} para R$ ${Number(data.valor).toFixed(2).replace('.', ',')}`,
          created_by: user?.id,
        } as any);
      }
      setEditingReceita(null);
      toast.success('Parcela atualizada!');
    } catch {
      toast.error('Erro ao atualizar parcela');
    } finally {
      setEditSaving(false);
    }
  };

  const handleUploadDocumentos = async (files: FileList) => {
    if (!aluno?.id || !aluno?.escola_id) return;
    setUploading(true);
    let successCount = 0;
    for (const file of Array.from(files)) {
      const sanitizedName = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '');
      const filePath = `${aluno.escola_id}/${aluno.id}/${Date.now()}_${sanitizedName}`;
      const { error: uploadErr } = await supabase.storage.from('aluno-documentos').upload(filePath, file);
      if (uploadErr) {
        toast.error(`Erro ao enviar ${file.name}: ${uploadErr.message}`);
        continue;
      }
      const { data: urlData } = supabase.storage.from('aluno-documentos').getPublicUrl(filePath);
      const { error: insertErr } = await supabase.from('aluno_documentos').insert({
        aluno_id: aluno.id,
        escola_id: aluno.escola_id,
        nome: file.name,
        url: urlData.publicUrl,
        tamanho: file.size,
      });
      if (insertErr) {
        toast.error(`Erro ao registrar ${file.name}: ${insertErr.message}`);
        continue;
      }
      successCount++;
    }
    setUploading(false);
    queryClient.invalidateQueries({ queryKey: ['aluno-documentos', aluno.id] });
    if (successCount > 0) {
      toast.success(`${successCount} documento(s) enviado(s)!`);
    }
  };

  const alunoContratos = contratos.filter((c: any) => c.aluno_id === aluno.id);
  const alunoReceitas = receitas.filter((r: any) => r.aluno_id === aluno.id)
    .sort((a: any, b: any) => new Date(a.data_vencimento).getTime() - new Date(b.data_vencimento).getTime());
  const alunoTurmaIds = turmaAlunos.filter((ta: any) => ta.aluno_id === aluno.id).map((ta: any) => ta.turma_id);
  const alunoTurmas = turmas.filter((t: any) => alunoTurmaIds.includes(t.id));
  const alunoPresencas = presencas.filter((p: any) => p.aluno_id === aluno.id);
  const alunoReposicoes = reposicoes.filter((r: any) => r.aluno_id === aluno.id);
  const cursoNome = cursos.find((c: any) => c.id === aluno.curso_id)?.nome || '—';

  const handleDownloadPdf = async (contrato: any) => {
    const escola = escolas.find((e: any) => e.id === contrato.escola_id);
    const globalTemplate = templates.find((t: any) => t.is_global && t.ativo);
    const escolaTemplate = templates.find((t: any) => !t.is_global && t.escola_id === contrato.escola_id);
    const plano = planos.find((p: any) => p.id === contrato.plano_id);
    const turma = turmas.find((t: any) => t.id === contrato.turma_id);

    const isMaiorDeIdade = aluno.data_nascimento
      ? Math.floor((new Date().getTime() - new Date(aluno.data_nascimento + 'T00:00:00').getTime()) / (365.25 * 24 * 60 * 60 * 1000)) >= 18
      : true;

    try {
      await generateContratoPdf({
        nomeAluno: aluno.nome,
        cpfAluno: aluno.cpf || '',
        rgAluno: aluno.rg || undefined,
        dataNascimento: aluno.data_nascimento || '',
        enderecoAluno: aluno.endereco || undefined,
        nacionalidadeAluno: aluno.nacionalidade || undefined,
        estadoCivilAluno: aluno.estado_civil || undefined,
        profissaoAluno: aluno.profissao || undefined,
        responsavelNome: aluno.responsavel_nome || undefined,
        responsavelCpf: aluno.responsavel_cpf || undefined,
        escolaNome: escola?.nome || '',
        valorMensalidade: contrato.valor_mensalidade,
        valorMaterial: contrato.valor_material,
        taxaMatricula: contrato.taxa_matricula,
        quantidadeParcelas: contrato.quantidade_parcelas,
        dataInicio: contrato.data_inicio,
        dataFim: contrato.data_fim || undefined,
        turmaNome: turma?.nome || undefined,
        planoNome: plano?.nome || undefined,
        clausulas: (globalTemplate?.clausulas as string[]) || [],
        templateConteudo: globalTemplate?.conteudo || undefined,
        razaoSocial: escolaTemplate?.razao_social || globalTemplate?.razao_social || undefined,
        cnpj: escolaTemplate?.cnpj || globalTemplate?.cnpj || undefined,
        enderecoEscola: escolaTemplate?.endereco_escola || globalTemplate?.endereco_escola || undefined,
        socioNome: escolaTemplate?.socio_nome || globalTemplate?.socio_nome || undefined,
        socioNacionalidade: escolaTemplate?.socio_nacionalidade || globalTemplate?.socio_nacionalidade || undefined,
        socioEstadoCivil: escolaTemplate?.socio_estado_civil || globalTemplate?.socio_estado_civil || undefined,
        socioProfissao: escolaTemplate?.socio_profissao || globalTemplate?.socio_profissao || undefined,
        socioCpf: escolaTemplate?.socio_cpf || globalTemplate?.socio_cpf || undefined,
        socioRg: escolaTemplate?.socio_rg || globalTemplate?.socio_rg || undefined,
        socioEndereco: escolaTemplate?.socio_endereco || globalTemplate?.socio_endereco || undefined,
        cidadeFranquia: escolaTemplate?.cidade_franquia || globalTemplate?.cidade_franquia || undefined,
        papelTimbradoUrl: escolaTemplate?.papel_timbrado_url || globalTemplate?.papel_timbrado_url || undefined,
        cursoNome: cursoNome !== '—' ? cursoNome : undefined,
        testemunha1Nome: contrato.testemunha1_nome || undefined,
        testemunha1Cpf: contrato.testemunha1_cpf || undefined,
        testemunha2Nome: contrato.testemunha2_nome || undefined,
        testemunha2Cpf: contrato.testemunha2_cpf || undefined,
        alunoMaiorDeIdade: isMaiorDeIdade,
      });
    } catch (error) {
      console.error('Erro ao gerar PDF do contrato:', error);
      toast.error('Erro ao gerar o PDF do contrato. Tente novamente.');
    }
  };

  const InfoRow = ({ label, value }: { label: string; value: string | null | undefined }) => (
    <div className="flex justify-between py-1.5 border-b border-border/40 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-foreground">{value || '—'}</span>
    </div>
  );


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span>{aluno.nome}</span>
            <Badge className={statusColors[aluno.status] || ''}>{statusLabels[aluno.status] || aluno.status}</Badge>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="dados" className="w-full">
          <TabsList className="w-full grid grid-cols-10 gap-0.5">
            <TabsTrigger value="dados" className="text-[10px] px-1"><User className="h-3 w-3 mr-0.5" />Dados</TabsTrigger>
            <TabsTrigger value="financeiro" className="text-[10px] px-1"><DollarSign className="h-3 w-3 mr-0.5" />Financ.</TabsTrigger>
            <TabsTrigger value="contrato" className="text-[10px] px-1"><FileText className="h-3 w-3 mr-0.5" />Contrato</TabsTrigger>
            <TabsTrigger value="historico" className="text-[10px] px-1"><History className="h-3 w-3 mr-0.5" />Históric.</TabsTrigger>
            <TabsTrigger value="turmas" className="text-[10px] px-1"><BookOpen className="h-3 w-3 mr-0.5" />Turmas</TabsTrigger>
            <TabsTrigger value="aulas" className="text-[10px] px-1"><Calendar className="h-3 w-3 mr-0.5" />Aulas</TabsTrigger>
            <TabsTrigger value="notas" className="text-[10px] px-1"><GraduationCap className="h-3 w-3 mr-0.5" />Notas</TabsTrigger>
            <TabsTrigger value="reposicoes" className="text-[10px] px-1"><RotateCcw className="h-3 w-3 mr-0.5" />Repos.</TabsTrigger>
            <TabsTrigger value="documentos" className="text-[10px] px-1"><Paperclip className="h-3 w-3 mr-0.5" />Docs</TabsTrigger>
            <TabsTrigger value="feedbacks" className="text-[10px] px-1"><MessageSquare className="h-3 w-3 mr-0.5" />Feedb.</TabsTrigger>
          </TabsList>

          {/* DADOS CADASTRAIS */}
          <TabsContent value="dados" className="space-y-3 mt-4">
            <Card>
              <CardContent className="pt-4 space-y-0">
                <InfoRow label="Nome" value={aluno.nome} />
                <InfoRow label="CPF" value={aluno.cpf} />
                <InfoRow label="RG" value={aluno.rg} />
                <InfoRow label="Data de Nascimento" value={formatDate(aluno.data_nascimento)} />
                <InfoRow label="Gênero" value={aluno.genero} />
                <InfoRow label="Email" value={aluno.email} />
                <InfoRow label="Telefone" value={aluno.telefone} />
                <InfoRow label="Endereço" value={aluno.endereco} />
                <InfoRow label="Nacionalidade" value={aluno.nacionalidade} />
                <InfoRow label="Profissão" value={aluno.profissao} />
                <InfoRow label="Estado Civil" value={aluno.estado_civil} />
                <InfoRow label="Curso" value={cursoNome} />
                <InfoRow label="Data de Ingresso" value={formatDate(aluno.data_ingresso)} />
              </CardContent>
            </Card>
            {aluno.responsavel_nome && (
              <Card>
                <CardContent className="pt-4 space-y-0">
                  <p className="text-sm font-semibold text-foreground mb-2">Responsável</p>
                  <InfoRow label="Nome" value={aluno.responsavel_nome} />
                  <InfoRow label="CPF" value={aluno.responsavel_cpf} />
                  <InfoRow label="Telefone" value={aluno.responsavel_telefone} />
                </CardContent>
              </Card>
            )}
            {aluno.status === 'trancado' && aluno.data_retorno_trancamento && (
              <Card className="border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                <CardContent className="pt-4 space-y-0">
                  <InfoRow label="Data Trancamento" value={formatDate(aluno.data_trancamento)} />
                  <InfoRow label="Retorno Previsto" value={formatDate(aluno.data_retorno_trancamento)} />
                  <InfoRow label="Dias Restantes" value={`${differenceInDays(new Date(aluno.data_retorno_trancamento + 'T00:00:00'), new Date())} dias`} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* FINANCEIRO */}
          <TabsContent value="financeiro" className="space-y-3 mt-4">
            {(() => {
              const mensalidades = alunoReceitas.filter((r: any) => r.tipo === 'mensalidade');
              const materiais = alunoReceitas.filter((r: any) => r.tipo === 'material');
              const taxas = alunoReceitas.filter((r: any) => r.tipo === 'taxa_matricula');
              const outros = alunoReceitas.filter((r: any) => !['mensalidade', 'material', 'taxa_matricula'].includes(r.tipo));
              const pagas = mensalidades.filter((r: any) => r.pago).length;
              const totalParcelas = mensalidades.length;
              const valorMensal = mensalidades[0]?.valor;
              const materialTotal = materiais.reduce((s: number, r: any) => s + Number(r.valor), 0);
              const materialPago = materiais.every((r: any) => r.pago);
              const taxaTotal = taxas.reduce((s: number, r: any) => s + Number(r.valor), 0);
              const taxaPaga = taxas.every((r: any) => r.pago);

              const renderList = (items: any[]) => items.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-2">Nenhum lançamento</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {items.sort((a: any, b: any) => new Date(a.data_vencimento).getTime() - new Date(b.data_vencimento).getTime()).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border/40 last:border-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted-foreground">
                          {r.tipo === 'mensalidade' && r.parcela_atual && r.total_parcelas ? `${r.parcela_atual}/${r.total_parcelas} — ` : ''}
                          {formatDate(r.data_vencimento)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{formatCurrency(r.valor)}</span>
                        <Badge className={r.pago ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}>
                          {r.pago ? 'Pago' : 'Pendente'}
                        </Badge>
                        {!r.pago && !r.cancelado && updateReceita && (
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setEditingReceita(r)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );

              return (
                <>
                  {/* Subcards resumo */}
                  <div className="grid grid-cols-3 gap-2">
                    <FinSubcard
                      icon={<BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                      label="Parcelas"
                      info={totalParcelas > 0 ? `${pagas}/${totalParcelas} pagas` : 'Nenhuma'}
                      valor={valorMensal ? `${formatCurrency(valorMensal)}/mês` : '—'}
                      color="blue"
                      active={finSection === 'mensalidade'}
                      onClick={() => setFinSection(finSection === 'mensalidade' ? null : 'mensalidade')}
                    />
                    <FinSubcard
                      icon={<Package className="h-4 w-4 text-purple-600 dark:text-purple-400" />}
                      label="Material"
                      info={materiais.length > 0 ? (materialPago ? 'Pago' : 'Pendente') : 'Nenhum'}
                      valor={materialTotal > 0 ? formatCurrency(materialTotal) : '—'}
                      color="purple"
                      active={finSection === 'material'}
                      onClick={() => setFinSection(finSection === 'material' ? null : 'material')}
                    />
                    <FinSubcard
                      icon={<Tag className="h-4 w-4 text-orange-600 dark:text-orange-400" />}
                      label="Taxa"
                      info={taxas.length > 0 ? (taxaPaga ? 'Pago' : 'Pendente') : 'Nenhuma'}
                      valor={taxaTotal > 0 ? formatCurrency(taxaTotal) : '—'}
                      color="orange"
                      active={finSection === 'taxa_matricula'}
                      onClick={() => setFinSection(finSection === 'taxa_matricula' ? null : 'taxa_matricula')}
                    />
                  </div>

                  {/* Lista expandida */}
                  {finSection === 'mensalidade' && (
                    <Card><CardContent className="pt-3">{renderList(mensalidades)}</CardContent></Card>
                  )}
                  {finSection === 'material' && (
                    <Card><CardContent className="pt-3">
                      {renderList(materiais)}
                      <ProximosMateriaisSection alunoId={aluno.id} escolaId={aluno.escola_id} />
                    </CardContent></Card>
                  )}
                  {finSection === 'taxa_matricula' && (
                    <Card><CardContent className="pt-3">{renderList(taxas)}</CardContent></Card>
                  )}
                  {outros.length > 0 && (
                    <Card><CardContent className="pt-3">
                      <p className="text-sm font-semibold text-foreground mb-2">Outros</p>
                      {renderList(outros)}
                    </CardContent></Card>
                  )}
                </>
              );
            })()}
          </TabsContent>

          {/* CONTRATO */}
          <TabsContent value="contrato" className="space-y-3 mt-4">
            {alunoContratos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum contrato encontrado</p>
            ) : alunoContratos.map((c: any) => (
              <Card key={c.id}>
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-foreground">
                      Contrato — <Badge className={statusColors[c.status] || ''}>{statusLabels[c.status] || c.status}</Badge>
                    </p>
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => handleDownloadPdf(c)}>
                      <Download className="h-3.5 w-3.5" />
                      Baixar PDF
                    </Button>
                  </div>
                  <div className="space-y-0">
                    <InfoRow label="Plano" value={planos.find((p: any) => p.id === c.plano_id)?.nome} />
                    <InfoRow label="Mensalidade" value={formatCurrency(c.valor_mensalidade)} />
                    <InfoRow label="Material" value={formatCurrency(c.valor_material)} />
                    <InfoRow label="Taxa Matrícula" value={formatCurrency(c.taxa_matricula)} />
                    <InfoRow label="Parcelas" value={`${c.quantidade_parcelas}`} />
                    <InfoRow label="Início" value={formatDate(c.data_inicio)} />
                    <InfoRow label="Fim" value={formatDate(c.data_fim)} />
                    <InfoRow label="Turma" value={turmas.find((t: any) => t.id === c.turma_id)?.nome} />
                  </div>
                  {c.contrato_pdf_url && (
                    <div className="mt-3">
                      <p className="text-xs text-muted-foreground mb-2">Preview do contrato:</p>
                      <iframe
                        src={c.contrato_pdf_url}
                        className="w-full h-[400px] rounded-lg border border-border"
                        title="Preview do contrato"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* HISTÓRICO */}
          <TabsContent value="historico" className="space-y-3 mt-4">
            <Card>
              <CardContent className="pt-4 space-y-0">
                <InfoRow label="Status Atual" value={statusLabels[aluno.status] || aluno.status} />
                <InfoRow label="Data de Ingresso" value={formatDate(aluno.data_ingresso)} />
                {aluno.data_trancamento && <InfoRow label="Trancamento" value={formatDate(aluno.data_trancamento)} />}
                {aluno.data_cancelamento && <InfoRow label="Cancelamento" value={formatDate(aluno.data_cancelamento)} />}
                {aluno.data_renovacao && <InfoRow label="Renovação" value={formatDate(aluno.data_renovacao)} />}
              </CardContent>
            </Card>
            <EntregasLivroHistorico alunoId={aluno.id} />
          </TabsContent>

          {/* TURMAS (histórico) */}
          <TabsContent value="turmas" className="space-y-3 mt-4">
            {(() => {
              const meusVinculos = (turmaAlunos || [])
                .filter((ta: any) => ta.aluno_id === aluno.id)
                .sort((a: any, b: any) => {
                  const da = a.data_entrada ? new Date(a.data_entrada).getTime() : 0;
                  const db = b.data_entrada ? new Date(b.data_entrada).getTime() : 0;
                  return db - da;
                });
              if (meusVinculos.length === 0) {
                return <p className="text-sm text-muted-foreground text-center py-4">Aluno não vinculado a nenhuma turma</p>;
              }
              return meusVinculos.map((ta: any) => {
                const t = turmas.find((x: any) => x.id === ta.turma_id);
                if (!t) return null;
                const livroNome = livrosAll.find((l: any) => l.id === t.livro_id)?.nome || '—';
                const profNome = t.professor_id ? (profilesMap[t.professor_id] || '—') : '—';
                const turmaPresencas = alunoPresencas.filter((p: any) => p.turma_id === t.id);
                const totalPresente = turmaPresencas.filter((p: any) => p.presente).length;
                const statusNaTurma = ta.status || (ta.data_saida ? 'finalizado' : 'ativo');
                return (
                  <Card key={ta.id}>
                    <CardContent className="pt-4 space-y-0">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-semibold text-foreground">{t.nome}</p>
                        <Badge variant="outline" className="text-[10px]">{statusNaTurma}</Badge>
                      </div>
                      <InfoRow label="Módulo" value={livroNome} />
                      <InfoRow label="Dia/Horário" value={`${t.dias_semana || '—'} · ${t.horario || '—'}`} />
                      <InfoRow label="Professor" value={profNome} />
                      <InfoRow label="Início" value={formatDate(ta.data_entrada)} />
                      <InfoRow label="Término" value={ta.data_saida ? formatDate(ta.data_saida) : 'Em andamento'} />
                      {ta.motivo_saida && <InfoRow label="Motivo saída" value={ta.motivo_saida} />}
                      <InfoRow label="Aulas registradas" value={`${turmaPresencas.length}`} />
                      <InfoRow label="Presenças" value={`${totalPresente} de ${turmaPresencas.length}`} />
                      <InfoRow label="Frequência" value={turmaPresencas.length > 0 ? `${Math.round((totalPresente / turmaPresencas.length) * 100)}%` : '—'} />
                    </CardContent>
                  </Card>
                );
              });
            })()}
          </TabsContent>

          {/* AULAS (lista detalhada de aulas individuais) */}
          <TabsContent value="aulas" className="space-y-3 mt-4">
            {(() => {
              if (alunoTurmaAulas.length === 0) {
                return <p className="text-sm text-muted-foreground text-center py-4">Nenhuma aula encontrada</p>;
              }
              const vinculosByTurma: Record<string, { entrada: string | null; saida: string | null }> = {};
              (turmaAlunos || []).filter((ta: any) => ta.aluno_id === aluno.id).forEach((ta: any) => {
                vinculosByTurma[ta.turma_id] = { entrada: ta.data_entrada, saida: ta.data_saida };
              });

              const linhas = alunoTurmaAulas
                .filter((a: any) => {
                  const v = vinculosByTurma[a.turma_id];
                  if (!v) return false;
                  const dataAula = a.data_realizada || a.data_prevista;
                  if (!dataAula) return false;
                  if (v.entrada && dataAula < v.entrada) return false;
                  if (v.saida && dataAula > v.saida) return false;
                  return true;
                })
                .map((a: any) => {
                  const t = turmas.find((x: any) => x.id === a.turma_id);
                  const dataAula = a.data_realizada || a.data_prevista;
                  const presenca = alunoPresencas.find((p: any) => p.turma_id === a.turma_id && p.data_aula === dataAula);
                  const reposicao = alunoReposicoes.find((r: any) => r.data_reposicao === dataAula || r.data_falta === dataAula);

                  let situacao: { label: string; cls: string } = { label: 'Agendada', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' };
                  if (a.status === 'cancelada') {
                    situacao = { label: 'Cancelada', cls: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400' };
                  } else if (presenca?.tipo === 'reposicao' || (reposicao && reposicao.data_reposicao === dataAula)) {
                    situacao = { label: 'Reposição', cls: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' };
                  } else if (presenca?.presente === true) {
                    situacao = { label: 'Presente', cls: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' };
                  } else if (presenca?.presente === false) {
                    situacao = { label: 'Falta', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' };
                  } else if (dataAula < format(new Date(), 'yyyy-MM-dd')) {
                    situacao = { label: '—', cls: 'bg-muted text-muted-foreground' };
                  }

                  const profId = a.professor_override_id || t?.professor_id;
                  const profNome = profId ? (profilesMap[profId] || '—') : '—';
                  const livroNome = t ? (livrosAll.find((l: any) => l.id === t.livro_id)?.nome || '—') : '—';
                  const stepNum = a.step_override ?? a.step_numero;
                  const dia = format(new Date(dataAula + 'T00:00:00'), 'EEE', { locale: ptBR });
                  return { id: a.id, dataAula, dia, hora: t?.horario || '—', profNome, livroNome, stepNum, situacao };
                })
                .sort((a, b) => b.dataAula.localeCompare(a.dataAula));

              if (linhas.length === 0) {
                return <p className="text-sm text-muted-foreground text-center py-4">Nenhuma aula no período de matrícula</p>;
              }

              return (
                <Card>
                  <CardContent className="pt-3 px-2">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border/40 text-muted-foreground">
                            <th className="text-left p-1.5">Data</th>
                            <th className="text-left p-1.5">Dia</th>
                            <th className="text-left p-1.5">Hora</th>
                            <th className="text-left p-1.5">Professor</th>
                            <th className="text-left p-1.5">Módulo</th>
                            <th className="text-left p-1.5">Step</th>
                            <th className="text-left p-1.5">Situação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {linhas.map((l) => (
                            <tr key={l.id} className="border-b border-border/30 last:border-0">
                              <td className="p-1.5">{formatDate(l.dataAula)}</td>
                              <td className="p-1.5 capitalize">{l.dia}</td>
                              <td className="p-1.5">{l.hora}</td>
                              <td className="p-1.5">{l.profNome}</td>
                              <td className="p-1.5">{l.livroNome}</td>
                              <td className="p-1.5">{l.stepNum ?? '—'}</td>
                              <td className="p-1.5"><Badge className={`text-[10px] ${l.situacao.cls}`}>{l.situacao.label}</Badge></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </TabsContent>

          {/* NOTAS */}
          <TabsContent value="notas" className="space-y-3 mt-4">
            {alunoProvas.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma nota registrada</p>
            ) : alunoProvas.map((p: any) => {
              const livroNome = livrosAll.find((l: any) => l.id === p.livro_id)?.nome || '—';
              return (
                <Card key={p.id}>
                  <CardContent className="pt-4 space-y-0">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-foreground">{livroNome} · Step {p.step_numero}</p>
                      {p.nota != null && (
                        <Badge className="bg-primary/10 text-primary border-primary/20">Nota: {Number(p.nota).toFixed(1)}</Badge>
                      )}
                    </div>
                    <InfoRow label="Data correção" value={p.corrigido_at ? format(new Date(p.corrigido_at), 'dd/MM/yyyy') : '—'} />
                    {p.nota_listening != null && <InfoRow label="Listening" value={String(p.nota_listening)} />}
                    {p.nota_speaking != null && <InfoRow label="Speaking" value={String(p.nota_speaking)} />}
                    {p.nota_reading != null && <InfoRow label="Reading" value={String(p.nota_reading)} />}
                    {p.nota_overview != null && <InfoRow label="Overview" value={String(p.nota_overview)} />}
                    {p.conceito_listening && <InfoRow label="Conceito Listening" value={p.conceito_listening} />}
                    {p.conceito_speaking && <InfoRow label="Conceito Speaking" value={p.conceito_speaking} />}
                    {p.feedback && (
                      <div className="mt-2 p-2 rounded-lg bg-muted/40">
                        <p className="text-xs font-medium text-foreground mb-1">Feedback:</p>
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap">{p.feedback}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>


          {/* REPOSIÇÕES */}
          <TabsContent value="reposicoes" className="space-y-3 mt-4">
            {alunoReposicoes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma reposição registrada</p>
            ) : alunoReposicoes.map((r: any) => {
              const turmaOriginal = turmas.find((t: any) => t.id === r.turma_original_id);
              const turmaRepo = turmas.find((t: any) => t.id === r.turma_reposicao_id);
              return (
                <Card key={r.id}>
                  <CardContent className="pt-4 space-y-0">
                    <InfoRow label="Status" value={r.status} />
                    <InfoRow label="Data" value={formatDate(r.data_reposicao)} />
                    <InfoRow label="Turma Original" value={turmaOriginal?.nome} />
                    <InfoRow label="Turma Reposição" value={turmaRepo?.nome} />
                    <InfoRow label="Motivo" value={r.motivo} />
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* FEEDBACKS */}
          <TabsContent value="feedbacks" className="space-y-3 mt-4">
            {/* Feedbacks de Aula (professor) */}
            {alunoAulaFeedbacks.length > 0 && (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Aula</p>
                {alunoAulaFeedbacks.map((fb: any) => {
                  const t = turmas.find((x: any) => x.id === fb.turma_id);
                  const autor = fb.created_by ? (profilesMap[fb.created_by] || '—') : '—';
                  // Derivar data real da aula (turma_aulas) por turma_id + step_numero=aula_numero
                  const aulaMatch = alunoTurmaAulas.find(
                    (a: any) => a.turma_id === fb.turma_id && a.step_numero === fb.aula_numero
                  );
                  const dataAulaReal = aulaMatch?.data_realizada || aulaMatch?.data_prevista;
                  const dataLabel = dataAulaReal
                    ? format(new Date(dataAulaReal + 'T12:00:00'), 'dd/MM/yyyy')
                    : format(new Date(fb.created_at), 'dd/MM/yyyy');
                  const tooltipReg = format(new Date(fb.created_at), "dd/MM/yyyy 'às' HH:mm");
                  return (
                    <Card key={fb.id}>
                      <CardContent className="pt-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-foreground flex-1">{fb.feedback || '—'}</p>
                          {fb.nota != null && (
                            <Badge className="bg-primary/10 text-primary border-primary/20 shrink-0">Nota: {Number(fb.nota).toFixed(1)}</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground" title={`Registrado em ${tooltipReg}`}>
                          {dataLabel}
                          {t?.nome && ` · ${t.nome}`}
                          {fb.aula_numero != null && ` · Aula ${fb.aula_numero}`}
                          {` · ${autor}`}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </>
            )}

            {/* Feedbacks Administrativos */}
            {alunoFeedbacks.length > 0 && (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Administrativo</p>
                {alunoFeedbacks.map((fb: any) => (
                  <Card key={fb.id}>
                    <CardContent className="pt-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <p className="text-sm text-foreground">{fb.descricao}</p>
                        <Badge className={fb.status === 'em_aberto'
                          ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                          : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        }>
                          {fb.status === 'em_aberto' ? 'Em aberto' : 'Resolvido'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{format(new Date(fb.created_at), 'dd/MM/yyyy HH:mm')}</p>
                      {fb.detalhes_resolucao && (
                        <div className="p-2 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/30">
                          <p className="text-xs font-medium text-green-800 dark:text-green-400">Resolução:</p>
                          <p className="text-xs text-muted-foreground">{fb.detalhes_resolucao}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </>
            )}

            {/* Feedbacks Pedagógicos */}
            {feedbacksPedagogico.length > 0 && (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-2">Pedagógico</p>
                {feedbacksPedagogico.map((fb: any) => (
                  <Card key={fb.id}>
                    <CardContent className="pt-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <p className="text-sm text-foreground">{fb.descricao}</p>
                        <Badge className={
                          fb.status === 'resolvido' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          : fb.status === 'em_andamento' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                        }>
                          {fb.status === 'resolvido' ? 'Resolvido' : fb.status === 'em_andamento' ? 'Em andamento' : fb.status === 'lido' ? 'Lido' : 'Novo'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(fb.data_ocorrencia + 'T00:00:00'), 'dd/MM/yyyy')} · Pedagógico
                      </p>
                      {fb.detalhes_resolucao && (
                        <div className="p-2 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/30">
                          <p className="text-xs font-medium text-green-800 dark:text-green-400">Resolução:</p>
                          <p className="text-xs text-muted-foreground">{fb.detalhes_resolucao}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </>
            )}

            {alunoFeedbacks.length === 0 && feedbacksPedagogico.length === 0 && alunoAulaFeedbacks.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum feedback registrado</p>
            )}
          </TabsContent>

          {/* DOCUMENTOS */}
          <TabsContent value="documentos" className="space-y-3 mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">Documentos ({alunoDocumentos.length})</p>
              <label className={`flex items-center gap-1.5 text-xs ${uploading ? 'pointer-events-none opacity-60' : 'cursor-pointer text-primary hover:underline'}`}>
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? 'Enviando arquivos...' : 'Adicionar'}
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="hidden"
                  disabled={uploading}
                  onChange={e => { if (e.target.files?.length) handleUploadDocumentos(e.target.files); e.target.value = ''; }}
                />
              </label>
            </div>
            {uploading && (
              <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-sm">Enviando arquivos, aguarde...</span>
              </div>
            )}
            {!uploading && alunoDocumentos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum documento anexado</p>
            ) : !uploading && alunoDocumentos.map((doc: any) => (
              <Card key={doc.id}>
                <CardContent className="pt-3 pb-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{doc.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(doc.created_at), 'dd/MM/yyyy HH:mm')}
                      {doc.tamanho && ` · ${(doc.tamanho / 1024).toFixed(0)} KB`}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className="gap-1.5 shrink-0" asChild>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" /> Abrir
                    </a>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        <EditarLancamentoDialog
          open={!!editingReceita}
          onOpenChange={(v) => { if (!v) setEditingReceita(null); }}
          lancamento={editingReceita}
          tipo="receita"
          onSave={handleSaveReceitaIndividual}
          isPending={editSaving}
        />
      </DialogContent>
    </Dialog>
  );
}