import { useState, useMemo, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useReceitas } from '@/hooks/useReceitas';
import { useDespesas } from '@/hooks/useDespesas';
import { useAlunos } from '@/hooks/useAlunos';
import { useAuth } from '@/contexts/AuthContext';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { useEscolas } from '@/hooks/useEscolas';
import { FinanceiroDashboard } from '@/components/financeiro/FinanceiroDashboard';
import { RecebimentosTab } from '@/components/financeiro/RecebimentosTab';
import { DespesasTab } from '@/components/financeiro/DespesasTab';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DollarSign, Plus, Banknote, CalendarClock } from 'lucide-react';
import { usePedCursos } from '@/hooks/usePedCursos';
import { LancarRecebimentoDialog } from '@/components/financeiro/LancarRecebimentoDialog';
import { AlterarVencimentoDialog } from '@/components/financeiro/AlterarVencimentoDialog';

const TIPOS_RECEITA = [
  { key: 'mensalidade', label: 'Mensalidades' },
  { key: 'material', label: 'Material Didático' },
  { key: 'taxa_matricula', label: 'Taxa de Matrícula' },
  { key: 'renegociacao', label: 'Renegociação' },
  { key: 'cantina', label: 'Cantina' },
  { key: 'multa_rescisao', label: 'Multas Rescisão' },
  { key: 'reposicao', label: 'Reposições' },
];

const TIPOS_DESPESA = [
  { key: 'fixa', label: 'Fixa' },
  { key: 'variavel', label: 'Variável' },
  { key: 'folha_pagamento', label: 'Folha de Pagamento' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'imposto', label: 'Imposto' },
];

export default function Financeiro() {
  const { isCoordenadorPedagogico, isAdmin, isFranqueado, isAdm, escolaIds, dataLoaded } = useAuth();
  const { hasPermissao, loading: modulosLoading } = useEscolaModulos();
  const { receitas, registrarRecebimento, updateReceita, createReceita, deleteReceita } = useReceitas();
  const { despesas, registrarPagamento, updateDespesa, createDespesa, deleteDespesa } = useDespesas();
  const { alunos } = useAlunos();
  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { escolas } = useEscolas();

  // Unified filter sync: admin gets first active escola, others get their own
  useEffect(() => {
    if (isAdmin) {
      if (escolaFilter === 'all' && escolas.length > 0) {
        const ativas = escolas.filter(e => e.ativa);
        if (ativas.length > 0) setEscolaFilter(ativas[0].id);
      }
    } else if (escolaIds?.length) {
      setEscolaFilter(escolaIds[0]);
    }
  }, [escolaIds, isAdmin, escolas]);
  const [activeTab, setActiveTab] = useState('financeiro');
  const [tabFilter, setTabFilter] = useState<string | undefined>();

  // Create dialogs
  const [showCreateReceita, setShowCreateReceita] = useState(false);
  const [showCreateDespesa, setShowCreateDespesa] = useState(false);
  const [showLancarRecebimento, setShowLancarRecebimento] = useState(false);
  const [showAlterarVencimento, setShowAlterarVencimento] = useState(false);
  const now = new Date();
  const [receitaForm, setReceitaForm] = useState({ aluno_id: '', tipo: 'mensalidade', valor: '', data_vencimento: '', observacoes: '', livro_id: '', total_parcelas: '' });
  const { livros: pedLivros } = usePedCursos();

  const [despesaForm, setDespesaForm] = useState({ tipo: 'variavel', nome: '', valor: '', recorrente: false, total_parcelas: '', data_vencimento: '', observacoes: '', frequencia_recorrencia: 'mensal', favorecido: '', pago_na_criacao: false, data_pagamento: '', forma_pagamento: '' });

  const receitasFiltradas = useMemo(() => filterByEscola(receitas), [receitas, filterByEscola]);
  const despesasFiltradas = useMemo(() => filterByEscola(despesas), [despesas, filterByEscola]);

  // Wait for auth and permissions to load before deciding access
  if (!dataLoaded || modulosLoading) {
    return (
      <AdministrativoLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AdministrativoLayout>
    );
  }

  // Access rule — must match AdministrativoSidebar logic
  const canSeeFinanceiro = isAdmin || isFranqueado || isAdm || hasPermissao('ver_financeiro');
  const isCoordenadorOnly = isCoordenadorPedagogico && !isAdmin && !isFranqueado && !isAdm;
  if (isCoordenadorOnly || !canSeeFinanceiro) {
    return <Navigate to="/administrativo" replace />;
  }

  // Granular permission flags
  const canSeeRecebimentosMes = isFranqueado || isAdmin || hasPermissao('ver_recebimentos_mes');
  const canSeeResumoMes = isFranqueado || isAdmin || hasPermissao('ver_resumo_mes');
  const canSeeDespesas = isFranqueado || isAdmin || hasPermissao('ver_despesas');
  const canLancarRecebimento = isFranqueado || isAdmin || isAdm || hasPermissao('lancar_recebimento');
  const canAlterarVencimento = isFranqueado || isAdmin || isAdm || hasPermissao('alterar_vencimento');
  const canSeeFluxoCaixa = isFranqueado || isAdmin || hasPermissao('ver_fluxo_caixa');
  const canSeeReceitasVsDespesas = isFranqueado || isAdmin || hasPermissao('ver_receitas_vs_despesas');
  const canSeeInadimplenciaDetalhes = isFranqueado || isAdmin || hasPermissao('ver_inadimplencia_detalhes');
  const hideSensitiveValues = !isAdmin && !isFranqueado && !hasPermissao('ver_receitas_despesas');
  const canSeeTopCategorias = isFranqueado || isAdmin || hasPermissao('ver_top_categorias');
  const canSeeDespesasVencidas = isFranqueado || isAdmin || hasPermissao('ver_despesas_vencidas');
  const canSeeDespesasAVencer = isFranqueado || isAdmin || hasPermissao('ver_despesas_a_vencer');

  const handleNavigate = (tab: string, filter: string) => {
    setActiveTab(tab);
    setTabFilter(filter);
  };

  const handleCreateReceita = () => {
    if (!escolaIds?.[0] || !receitaForm.valor || !receitaForm.data_vencimento) return;
    const totalParcelas = Number(receitaForm.total_parcelas) || 1;
    const baseDate = new Date(receitaForm.data_vencimento + 'T12:00:00');
    
    for (let i = 0; i < totalParcelas; i++) {
      const venc = new Date(baseDate);
      venc.setMonth(venc.getMonth() + i);
      const vencStr = venc.toISOString().split('T')[0];
      const mesRef = venc.getMonth() + 1;
      const anoRef = venc.getFullYear();
      createReceita.mutate({
        escola_id: escolaIds[0],
        aluno_id: receitaForm.aluno_id || undefined,
        tipo: receitaForm.tipo as any,
        valor: Number(receitaForm.valor),
        data_vencimento: vencStr,
        mes_referencia: mesRef,
        ano_referencia: anoRef,
        observacoes: receitaForm.observacoes || undefined,
        livro_id: receitaForm.livro_id || undefined,
        total_parcelas: totalParcelas > 1 ? totalParcelas : undefined,
        parcela_atual: totalParcelas > 1 ? i + 1 : undefined,
      } as any);
    }
    setShowCreateReceita(false);
    setReceitaForm({ aluno_id: '', tipo: 'mensalidade', valor: '', data_vencimento: '', observacoes: '', livro_id: '', total_parcelas: '' });
  };

  const handleCreateDespesa = () => {
    if (!escolaIds?.[0] || !despesaForm.nome || !despesaForm.valor || !despesaForm.data_vencimento) return;
    const baseDate = new Date(despesaForm.data_vencimento + 'T12:00:00');
    let totalParcelas = 1;
    if (despesaForm.recorrente) {
      totalParcelas = despesaForm.frequencia_recorrencia === 'semanal' ? 52 : 12;
    } else if (despesaForm.total_parcelas) {
      totalParcelas = Number(despesaForm.total_parcelas);
    }

    for (let i = 0; i < totalParcelas; i++) {
      const venc = new Date(baseDate);
      if (despesaForm.recorrente && despesaForm.frequencia_recorrencia === 'semanal') {
        venc.setDate(venc.getDate() + i * 7);
      } else {
        venc.setMonth(venc.getMonth() + i);
      }
      const vencStr = venc.toISOString().split('T')[0];
      const mesRef = venc.getMonth() + 1;
      const anoRef = venc.getFullYear();
      const isPagoNaCriacao = i === 0 && despesaForm.pago_na_criacao;
      createDespesa.mutate({
        escola_id: escolaIds[0],
        tipo: despesaForm.tipo as any,
        nome: despesaForm.nome,
        valor: Number(despesaForm.valor),
        recorrente: despesaForm.recorrente,
        total_parcelas: totalParcelas > 1 ? totalParcelas : undefined,
        parcela_atual: totalParcelas > 1 ? i + 1 : undefined,
        data_vencimento: vencStr,
        mes_referencia: mesRef,
        ano_referencia: anoRef,
        observacoes: despesaForm.observacoes || undefined,
        favorecido: despesaForm.favorecido || undefined,
        pago: isPagoNaCriacao,
        data_pagamento: isPagoNaCriacao ? (despesaForm.data_pagamento || vencStr) : undefined,
      } as any);
    }
    setShowCreateDespesa(false);
    setDespesaForm({ tipo: 'variavel', nome: '', valor: '', recorrente: false, total_parcelas: '', data_vencimento: '', observacoes: '', frequencia_recorrencia: 'mensal', favorecido: '', pago_na_criacao: false, data_pagamento: '', forma_pagamento: '' });
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <DollarSign className="h-6 w-6 text-primary" />
              Gestão Financeira
            </h1>
            <p className="text-muted-foreground text-sm">Controle completo de receitas e despesas</p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            {canLancarRecebimento && (
            <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={() => setShowLancarRecebimento(true)}>
              <Banknote className="h-4 w-4 mr-1" />Lançar Recebimento
            </Button>
            )}
            {canAlterarVencimento && (
            <Button className="bg-yellow-500 hover:bg-yellow-600 text-white" onClick={() => setShowAlterarVencimento(true)}>
              <CalendarClock className="h-4 w-4 mr-1" />Alterar Vencimento
            </Button>
            )}
            <Button variant="outline" onClick={() => setShowCreateReceita(true)}>
              <Plus className="h-4 w-4 mr-1" />Nova Receita
            </Button>
            {canSeeDespesas && (
            <Button variant="outline" onClick={() => setShowCreateDespesa(true)}>
              <Plus className="h-4 w-4 mr-1" />Nova Despesa
            </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={v => { setActiveTab(v); setTabFilter(undefined); }}>
          <TabsList className={`grid w-full max-w-md ${canSeeDespesas ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <TabsTrigger value="financeiro">Financeiro</TabsTrigger>
            <TabsTrigger value="recebimentos">Recebimentos</TabsTrigger>
            {canSeeDespesas && <TabsTrigger value="despesas">Despesas</TabsTrigger>}
          </TabsList>

          <TabsContent value="financeiro" className="mt-6">
            <FinanceiroDashboard
              receitas={receitasFiltradas}
              despesas={despesasFiltradas}
              onNavigate={handleNavigate}
              permissions={{
                recebimentosMes: canSeeRecebimentosMes,
                resumoMes: canSeeResumoMes,
                fluxoCaixa: canSeeFluxoCaixa,
                receitasVsDespesas: canSeeReceitasVsDespesas,
                inadimplenciaDetalhes: canSeeInadimplenciaDetalhes,
                topCategorias: canSeeTopCategorias,
                despesasVencidas: canSeeDespesasVencidas,
                despesasAVencer: canSeeDespesasAVencer,
              }}
            />
          </TabsContent>

          <TabsContent value="recebimentos" className="mt-6">
            <RecebimentosTab
              receitas={receitasFiltradas}
              initialFilter={tabFilter}
              onRegistrarRecebimento={data => registrarRecebimento.mutate(data)}
              onUpdate={data => updateReceita.mutate(data)}
              onDelete={id => deleteReceita.mutate(id)}
              onCreateReceita={data => createReceita.mutate(data)}
              isPending={registrarRecebimento.isPending || updateReceita.isPending}
              hideSensitiveValues={hideSensitiveValues}
            />
          </TabsContent>

          <TabsContent value="despesas" className="mt-6">
            <DespesasTab
              despesas={despesasFiltradas}
              initialFilter={tabFilter}
              onRegistrarPagamento={data => registrarPagamento.mutate(data)}
              onUpdate={data => updateDespesa.mutate(data)}
              onDelete={id => deleteDespesa.mutate(id)}
              isPending={registrarPagamento.isPending || updateDespesa.isPending}
            />
          </TabsContent>
        </Tabs>

        {/* Nova Receita Dialog */}
        <Dialog open={showCreateReceita} onOpenChange={setShowCreateReceita}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Receita</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Aluno (opcional)</Label>
                <Select value={receitaForm.aluno_id} onValueChange={v => setReceitaForm(f => ({ ...f, aluno_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{alunos.filter(a => a.status === 'ativo').map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={receitaForm.tipo} onValueChange={v => setReceitaForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_RECEITA.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {receitaForm.tipo === 'material' && (
                <div>
                  <Label>Módulo do Livro</Label>
                  <Select value={receitaForm.livro_id} onValueChange={v => setReceitaForm(f => ({ ...f, livro_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione o livro" /></SelectTrigger>
                    <SelectContent>{pedLivros.filter(l => l.ativo).map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label>Valor (R$)</Label>
                <Input type="number" value={receitaForm.valor} onChange={e => setReceitaForm(f => ({ ...f, valor: e.target.value }))} />
              </div>
              <div>
                <Label>Data Vencimento</Label>
                <Input type="date" value={receitaForm.data_vencimento} onChange={e => setReceitaForm(f => ({ ...f, data_vencimento: e.target.value }))} />
              </div>
              <div>
                <Label>Total de Parcelas</Label>
                <Input type="number" value={receitaForm.total_parcelas} onChange={e => setReceitaForm(f => ({ ...f, total_parcelas: e.target.value }))} placeholder="Pagamento único" min="1" />
              </div>
              <div>
                <Label>Observações</Label>
                <Input value={receitaForm.observacoes} onChange={e => setReceitaForm(f => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateReceita(false)}>Cancelar</Button>
              <Button onClick={handleCreateReceita} disabled={createReceita.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Nova Despesa Dialog */}
        <Dialog open={showCreateDespesa} onOpenChange={setShowCreateDespesa}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Despesa</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tipo</Label>
                <Select value={despesaForm.tipo} onValueChange={v => setDespesaForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_DESPESA.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Nome</Label>
                <Input value={despesaForm.nome} onChange={e => setDespesaForm(f => ({ ...f, nome: e.target.value }))} />
              </div>
              <div>
                <Label>Favorecido</Label>
                <Input value={despesaForm.favorecido} onChange={e => setDespesaForm(f => ({ ...f, favorecido: e.target.value }))} placeholder="Nome do favorecido" />
              </div>
              <div>
                <Label>Valor (R$)</Label>
                <Input type="number" value={despesaForm.valor} onChange={e => setDespesaForm(f => ({ ...f, valor: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={despesaForm.recorrente} onCheckedChange={v => setDespesaForm(f => ({ ...f, recorrente: v }))} />
                <Label>Recorrente</Label>
              </div>
              {despesaForm.recorrente && (
                <div>
                  <Label>Frequência</Label>
                  <Select value={despesaForm.frequencia_recorrencia} onValueChange={v => setDespesaForm(f => ({ ...f, frequencia_recorrencia: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="mensal">Mensal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!despesaForm.recorrente && (
                <div>
                  <Label>Total de Parcelas</Label>
                  <Input type="number" value={despesaForm.total_parcelas} onChange={e => setDespesaForm(f => ({ ...f, total_parcelas: e.target.value }))} placeholder="Pagamento único" />
                </div>
              )}
              <div>
                <Label>Data Vencimento</Label>
                <Input type="date" value={despesaForm.data_vencimento} onChange={e => setDespesaForm(f => ({ ...f, data_vencimento: e.target.value }))} />
              </div>
              <div>
                <Label>Observações</Label>
                <Input value={despesaForm.observacoes} onChange={e => setDespesaForm(f => ({ ...f, observacoes: e.target.value }))} />
              </div>
              <div className="border-t pt-3 space-y-3">
                <div className="flex items-center gap-3">
                  <Switch checked={despesaForm.pago_na_criacao} onCheckedChange={v => setDespesaForm(f => ({ ...f, pago_na_criacao: v }))} />
                  <Label>Já pago</Label>
                </div>
                {despesaForm.pago_na_criacao && (
                  <>
                    <div>
                      <Label>Data de Pagamento</Label>
                      <Input type="date" value={despesaForm.data_pagamento} onChange={e => setDespesaForm(f => ({ ...f, data_pagamento: e.target.value }))} />
                    </div>
                    <div>
                      <Label>Forma de Pagamento</Label>
                      <Select value={despesaForm.forma_pagamento} onValueChange={v => setDespesaForm(f => ({ ...f, forma_pagamento: v }))}>
                        <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dinheiro">Dinheiro</SelectItem>
                          <SelectItem value="pix">PIX</SelectItem>
                          <SelectItem value="cartao_credito">Cartão de Crédito</SelectItem>
                          <SelectItem value="cartao_debito">Cartão de Débito</SelectItem>
                          <SelectItem value="boleto">Boleto</SelectItem>
                          <SelectItem value="transferencia">Transferência</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDespesa(false)}>Cancelar</Button>
              <Button onClick={handleCreateDespesa} disabled={createDespesa.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <LancarRecebimentoDialog
          open={showLancarRecebimento}
          onOpenChange={setShowLancarRecebimento}
          receitas={receitasFiltradas}
          alunos={alunos}
          onRegistrarRecebimento={data => registrarRecebimento.mutate(data)}
          isPending={registrarRecebimento.isPending}
          escolaNome={escolas.find(e => e.id === escolaFilter)?.nome || ''}
        />
        <AlterarVencimentoDialog
          open={showAlterarVencimento}
          onOpenChange={setShowAlterarVencimento}
          receitas={receitasFiltradas}
          alunos={alunos}
          onUpdate={data => updateReceita.mutate(data)}
          isPending={updateReceita.isPending}
        />
      </div>
    </AdministrativoLayout>
  );
}
