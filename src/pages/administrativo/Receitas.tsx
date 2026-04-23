import { useState, useMemo, useEffect } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useReceitas } from '@/hooks/useReceitas';
import { useAlunos } from '@/hooks/useAlunos';
import { useEscolas } from '@/hooks/useEscolas';
import { useAuth } from '@/contexts/AuthContext';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { motion } from 'framer-motion';
import { Plus, CreditCard, BookOpen, Receipt, Coffee, Gavel, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { generateComprovantePagamento } from '@/lib/receitaPdfExport';
import { toast } from 'sonner';

const TIPOS = [
  { key: 'mensalidade', label: 'Mensalidades', icon: CreditCard },
  { key: 'material', label: 'Material Didático', icon: BookOpen },
  { key: 'taxa_matricula', label: 'Taxa de Matrícula', icon: Receipt },
  { key: 'cantina', label: 'Cantina', icon: Coffee },
  { key: 'multa_rescisao', label: 'Multas Rescisão', icon: Gavel },
  { key: 'reposicao', label: 'Reposições', icon: RefreshCw },
] as const;

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

function formatDateBR(dateStr: string) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export default function Receitas() {
  const now = new Date();
  const [selectedMes, setSelectedMes] = useState(now.getMonth() + 1);
  const [selectedAno, setSelectedAno] = useState(now.getFullYear());
  const [activeType, setActiveType] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const { receitas, createReceita, updateReceita } = useReceitas();
  const { alunos } = useAlunos();
  const { escolas } = useEscolas();
  const { escolaIds, isAdmin } = useAuth();
  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);

  const [form, setForm] = useState({ aluno_id: '', tipo: 'mensalidade', valor: '', data_vencimento: '', observacoes: '' });

  const receitasFiltradas = useMemo(() => filterByEscola(receitas), [receitas, filterByEscola]);
  const receitasMes = useMemo(() =>
    receitasFiltradas.filter(r => r.mes_referencia === selectedMes && r.ano_referencia === selectedAno),
    [receitasFiltradas, selectedMes, selectedAno]);
    

  const tipoTotals = useMemo(() => {
    const map: Record<string, number> = {};
    TIPOS.forEach(t => { map[t.key] = 0; });
    receitasMes.forEach(r => { if (map[r.tipo] !== undefined) map[r.tipo] += Number(r.valor); });
    return map;
  }, [receitasMes]);

  const filteredByType = useMemo(() =>
    receitasMes.filter(r => r.tipo === activeType), [receitasMes, activeType]);

  // Calculate parcela info for each receita
  const getParcelaInfo = (receita: any) => {
    if (!receita.aluno_id) return '-';
    const allForAluno = receitas
      .filter(r => r.aluno_id === receita.aluno_id && r.tipo === receita.tipo)
      .sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
    const index = allForAluno.findIndex(r => r.id === receita.id);
    if (index === -1) return '-';
    return `${index + 1}/${allForAluno.length}`;
  };

  const escolaNome = useMemo(() => {
    if (!escolaIds?.[0]) return 'Escola';
    return escolas.find(e => e.id === escolaIds[0])?.nome || 'Escola';
  }, [escolas, escolaIds]);

  const handleDarBaixa = async (receita: any) => {
    const hoje = format(new Date(), 'yyyy-MM-dd');
    try {
      await updateReceita.mutateAsync({ id: receita.id, pago: true, data_pagamento: hoje });
      
      const alunoNome = (receita as any).alunos?.nome || 'Não informado';
      generateComprovantePagamento({
        alunoNome,
        tipoReceita: receita.tipo,
        valor: Number(receita.valor),
        parcela: getParcelaInfo(receita),
        dataVencimento: formatDateBR(receita.data_vencimento),
        dataPagamento: formatDateBR(hoje),
        escolaNome,
        observacoes: receita.observacoes || undefined,
        livroNome: receita.tipo === 'material' ? ((receita as any).ped_livros?.nome || 'Livro não vinculado') : undefined,
      });
    } catch {
      toast.error('Erro ao dar baixa');
    }
  };

  const handleCreate = () => {
    if (!escolaIds?.[0] || !form.valor || !form.data_vencimento) return;
    createReceita.mutate({
      escola_id: escolaIds[0],
      aluno_id: form.aluno_id || undefined,
      tipo: form.tipo as any,
      valor: Number(form.valor),
      data_vencimento: form.data_vencimento,
      mes_referencia: selectedMes,
      ano_referencia: selectedAno,
      observacoes: form.observacoes || undefined,
    });
    setShowCreate(false);
    setForm({ aluno_id: '', tipo: 'mensalidade', valor: '', data_vencimento: '', observacoes: '' });
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Receitas</h1>
            <p className="text-muted-foreground text-sm">Gerenciamento de receitas por tipo</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            <Select value={String(selectedMes)} onValueChange={v => setSelectedMes(Number(v))}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>{MESES.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={String(selectedAno)} onValueChange={v => setSelectedAno(Number(v))}>
              <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
              <SelectContent>{[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Nova Receita</Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TIPOS.map((tipo, i) => (
            <motion.div key={tipo.key} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="cursor-pointer" onClick={() => setActiveType(tipo.key)}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{tipo.label}</CardTitle>
                  <tipo.icon className="h-4 w-4 text-emerald-500" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">R$ {tipoTotals[tipo.key].toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Detail dialog */}
        <Dialog open={!!activeType} onOpenChange={o => !o && setActiveType(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-auto">
            <DialogHeader>
              <DialogTitle>{TIPOS.find(t => t.key === activeType)?.label || 'Receitas'}</DialogTitle>
            </DialogHeader>
            {filteredByType.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma receita deste tipo no período.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Aluno</TableHead>
                    <TableHead>Parcela</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredByType.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>{(r as any).alunos?.nome || '-'}</TableCell>
                      <TableCell className="font-mono text-sm">{getParcelaInfo(r)}</TableCell>
                      <TableCell>R$ {Number(r.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                      <TableCell>{formatDateBR(r.data_vencimento)}</TableCell>
                      <TableCell>
                        {r.pago ? (
                          <Badge variant="default">Pago</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7"
                            disabled={updateReceita.isPending}
                            onClick={() => handleDarBaixa(r)}
                          >
                            Dar Baixa
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DialogContent>
        </Dialog>

        {/* Create dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Receita</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Aluno (opcional)</Label>
                <Select value={form.aluno_id} onValueChange={v => setForm(f => ({ ...f, aluno_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{alunos.filter(a => a.status === 'ativo').map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor (R$)</Label>
                <Input type="number" value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} />
              </div>
              <div>
                <Label>Data Vencimento</Label>
                <Input type="date" value={form.data_vencimento} onChange={e => setForm(f => ({ ...f, data_vencimento: e.target.value }))} />
              </div>
              <div>
                <Label>Observações</Label>
                <Input value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={createReceita.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdministrativoLayout>
  );
}
