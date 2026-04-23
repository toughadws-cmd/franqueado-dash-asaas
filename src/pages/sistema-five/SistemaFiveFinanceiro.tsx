import { useEffect, useState, useMemo } from "react";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, Trash2, Eye, Download, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, addMonths } from "date-fns";
import { SfStatusBadge, getStatus } from "@/components/sistema-five/SfStatusBadge";
import { SfFinanceiroFilters } from "@/components/sistema-five/SfFinanceiroFilters";
import { SfLancamentoFormDialog } from "@/components/sistema-five/SfLancamentoFormDialog";
import { SfLancamentoDetailDialog } from "@/components/sistema-five/SfLancamentoDetailDialog";
import { SfPagamentoDialog } from "@/components/sistema-five/SfPagamentoDialog";
import { SfFinanceiroDashboard } from "@/components/sistema-five/SfFinanceiroDashboard";
import { SfCategoriasManager } from "@/components/sistema-five/SfCategoriasManager";

export default function SistemaFiveFinanceiro() {
  const { empresaSelecionada } = useSistemaFive();
  const { toast } = useToast();
  const [lancamentos, setLancamentos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [fornecedores, setFornecedores] = useState<any[]>([]);
  const [contas, setContas] = useState<any[]>([]);

  // Dialog states
  const [formOpen, setFormOpen] = useState(false);
  const [editLancamento, setEditLancamento] = useState<any>(null);
  const [detailLancamento, setDetailLancamento] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [pagLancamento, setPagLancamento] = useState<any>(null);
  const [pagOpen, setPagOpen] = useState(false);

  // Filters
  const [busca, setBusca] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [categoriaFilter, setCategoriaFilter] = useState('todas');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  // Bulk
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const fetchAll = async () => {
    if (!empresaSelecionada) return;
    const eid = empresaSelecionada.id;
    const [l, cat, cli, forn, cont] = await Promise.all([
      supabase.from('sf_lancamentos').select('*').eq('empresa_id', eid).order('data_vencimento', { ascending: false }),
      supabase.from('sf_categorias').select('*').eq('empresa_id', eid),
      supabase.from('sf_clientes').select('id, nome').eq('empresa_id', eid),
      supabase.from('sf_fornecedores').select('id, nome').eq('empresa_id', eid),
      supabase.from('sf_contas_bancarias').select('id, nome').eq('empresa_id', eid).eq('ativa', true),
    ]);
    setLancamentos(l.data || []);
    setCategorias(cat.data || []);
    setClientes(cli.data || []);
    setFornecedores(forn.data || []);
    setContas(cont.data || []);
  };

  useEffect(() => { fetchAll(); }, [empresaSelecionada]);

  const handleStatusChange = async (id: string, updates: any) => {
    await supabase.from('sf_lancamentos').update(updates).eq('id', id);
    toast({ title: "Status atualizado" });
    fetchAll();
  };

  const handleSave = async (data: any) => {
    if (!empresaSelecionada) return;
    if (editLancamento) {
      const { tipo, recorrente, num_parcelas, ...rest } = data;
      await supabase.from('sf_lancamentos').update(rest).eq('id', editLancamento.id);
      toast({ title: "Lançamento atualizado" });
    } else {
      if (data.recorrente && data.num_parcelas > 1) {
        const parcelas = [];
        for (let i = 0; i < data.num_parcelas; i++) {
          const venc = format(addMonths(new Date(data.data_vencimento), i), 'yyyy-MM-dd');
          parcelas.push({
            empresa_id: empresaSelecionada.id,
            tipo: data.tipo,
            descricao: `${data.descricao} (${i + 1}/${data.num_parcelas})`,
            valor: data.valor,
            data_vencimento: venc,
            categoria_id: data.categoria_id,
            cliente_id: data.cliente_id,
            fornecedor_id: data.fornecedor_id,
            conta_id: data.conta_id,
            observacoes: data.observacoes,
            recorrente: true,
            num_parcelas: data.num_parcelas,
          });
        }
        await supabase.from('sf_lancamentos').insert(parcelas);
        toast({ title: `${data.num_parcelas} parcelas criadas` });
      } else {
        await supabase.from('sf_lancamentos').insert({
          empresa_id: empresaSelecionada.id,
          tipo: data.tipo,
          descricao: data.descricao,
          valor: data.valor,
          data_vencimento: data.data_vencimento,
          categoria_id: data.categoria_id,
          cliente_id: data.cliente_id,
          fornecedor_id: data.fornecedor_id,
          conta_id: data.conta_id,
          observacoes: data.observacoes,
        });
        toast({ title: "Lançamento criado" });
      }
    }
    setEditLancamento(null);
    fetchAll();
  };

  const handlePagamento = async (data: { valor: number; forma_pagamento: string; observacoes: string; data_pagamento: string }) => {
    if (!pagLancamento || !empresaSelecionada) return;
    const newPago = Number(pagLancamento.valor_pago || 0) + data.valor;
    const isPago = newPago >= Number(pagLancamento.valor);

    await Promise.all([
      supabase.from('sf_pagamentos' as any).insert({
        lancamento_id: pagLancamento.id,
        empresa_id: empresaSelecionada.id,
        valor: data.valor,
        forma_pagamento: data.forma_pagamento || null,
        data_pagamento: data.data_pagamento,
        observacoes: data.observacoes || null,
      }),
      supabase.from('sf_lancamentos').update({
        valor_pago: newPago,
        status: isPago ? 'pago' : 'pendente',
        data_pagamento: isPago ? data.data_pagamento : null,
        forma_pagamento: data.forma_pagamento || null,
      }).eq('id', pagLancamento.id),
    ]);
    toast({ title: isPago ? "Quitado!" : "Pagamento parcial registrado" });
    setPagLancamento(null);
    fetchAll();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('sf_lancamentos').delete().eq('id', id);
    toast({ title: "Lançamento excluído" });
    fetchAll();
  };

  const handleBulkPago = async () => {
    const ids = Array.from(selected);
    for (const id of ids) {
      const l = lancamentos.find(x => x.id === id);
      if (l && l.status !== 'pago') {
        await supabase.from('sf_lancamentos').update({
          valor_pago: Number(l.valor),
          status: 'pago',
          data_pagamento: format(new Date(), 'yyyy-MM-dd'),
        }).eq('id', id);
      }
    }
    toast({ title: `${ids.length} lançamentos quitados` });
    setSelected(new Set());
    fetchAll();
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selected);
    for (const id of ids) {
      await supabase.from('sf_lancamentos').delete().eq('id', id);
    }
    toast({ title: `${ids.length} lançamentos excluídos` });
    setSelected(new Set());
    fetchAll();
  };

  const exportCSV = (tipo: string) => {
    const filtered = lancamentos.filter(l => l.tipo === tipo);
    const header = 'Descrição,Valor,Valor Pago,Vencimento,Status,Categoria\n';
    const rows = filtered.map(l => {
      const cat = categorias.find(c => c.id === l.categoria_id)?.nome || '';
      return `"${l.descricao}",${l.valor},${l.valor_pago || 0},${l.data_vencimento},${l.status},"${cat}"`;
    }).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${tipo === 'receber' ? 'recebimentos' : 'pagamentos'}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const filterLancamentos = (tipo: string) => {
    return lancamentos.filter(l => {
      if (l.tipo !== tipo) return false;
      if (busca && !l.descricao.toLowerCase().includes(busca.toLowerCase())) return false;
      if (categoriaFilter !== 'todas' && l.categoria_id !== categoriaFilter) return false;
      if (de && l.data_vencimento < de) return false;
      if (ate && l.data_vencimento > ate) return false;
      if (statusFilter !== 'todos') {
        const s = getStatus(l);
        if (s !== statusFilter) return false;
      }
      return true;
    });
  };

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const renderTable = (tipo: string) => {
    const filtered = filterLancamentos(tipo);
    const isReceita = tipo === 'receber';
    return (
      <div className="space-y-3">
        <SfFinanceiroFilters
          busca={busca} onBuscaChange={setBusca}
          statusFilter={statusFilter} onStatusChange={setStatusFilter}
          categoriaFilter={categoriaFilter} onCategoriaChange={setCategoriaFilter}
          categorias={categorias.filter(c => c.tipo === (isReceita ? 'receita' : 'despesa'))}
          de={de} onDeChange={setDe} ate={ate} onAteChange={setAte}
        />

        {selected.size > 0 && (
          <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-md">
            <span className="text-sm text-muted-foreground">{selected.size} selecionado(s)</span>
            <Button size="sm" variant="outline" onClick={handleBulkPago}>Quitar selecionados</Button>
            <Button size="sm" variant="destructive" onClick={handleBulkDelete}>Excluir selecionados</Button>
          </div>
        )}

        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => exportCSV(tipo)}>
            <Download className="h-4 w-4 mr-1" /> CSV
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"><Checkbox checked={filtered.length > 0 && filtered.every(l => selected.has(l.id))} onCheckedChange={(c) => {
                if (c) setSelected(new Set(filtered.map(l => l.id)));
                else setSelected(new Set());
              }} /></TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>{isReceita ? 'Cliente' : 'Fornecedor'}</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">Nenhum lançamento</TableCell></TableRow>
            ) : filtered.map(l => {
              const entity = isReceita
                ? clientes.find(c => c.id === l.cliente_id)?.nome || '-'
                : fornecedores.find(f => f.id === l.fornecedor_id)?.nome || '-';
              const cat = categorias.find(c => c.id === l.categoria_id)?.nome || '-';
              return (
                <TableRow key={l.id} className={selected.has(l.id) ? 'bg-primary/5' : ''}>
                  <TableCell><Checkbox checked={selected.has(l.id)} onCheckedChange={() => toggleSelect(l.id)} /></TableCell>
                  <TableCell className="font-medium">{l.descricao}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{entity}</TableCell>
                  <TableCell>{fmt(Number(l.valor))}</TableCell>
                  <TableCell className="text-xs">{fmt(Number(l.valor_pago || 0))}</TableCell>
                  <TableCell className="text-xs">{l.data_vencimento}</TableCell>
                  <TableCell className="text-xs">{cat}</TableCell>
                  <TableCell><SfStatusBadge item={l} onStatusChange={handleStatusChange} /></TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {getStatus(l) !== 'pago' && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-green-500" title="Pagamento parcial" onClick={() => { setPagLancamento(l); setPagOpen(true); }}>
                          <DollarSign className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Ver detalhes" onClick={() => { setDetailLancamento(l); setDetailOpen(true); }}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Editar" onClick={() => { setEditLancamento(l); setFormOpen(true); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Excluir" onClick={() => handleDelete(l.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  };

  if (!empresaSelecionada) return <p className="text-muted-foreground p-4">Selecione uma empresa.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Financeiro</h2>
        <Button size="sm" onClick={() => { setEditLancamento(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Novo Lançamento
        </Button>
      </div>

      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="receber">A Receber</TabsTrigger>
          <TabsTrigger value="pagar">A Pagar</TabsTrigger>
          <TabsTrigger value="categorias">Categorias</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <SfFinanceiroDashboard lancamentos={lancamentos} categorias={categorias} />
        </TabsContent>

        <TabsContent value="receber">
          <Card><CardContent className="p-4">{renderTable('receber')}</CardContent></Card>
        </TabsContent>

        <TabsContent value="pagar">
          <Card><CardContent className="p-4">{renderTable('pagar')}</CardContent></Card>
        </TabsContent>

        <TabsContent value="categorias">
          <Card><CardContent className="p-4">
            <SfCategoriasManager categorias={categorias} empresaId={empresaSelecionada.id} onRefresh={fetchAll} />
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      <SfLancamentoFormDialog
        open={formOpen}
        onOpenChange={(o) => { setFormOpen(o); if (!o) setEditLancamento(null); }}
        onSave={handleSave}
        categorias={categorias}
        clientes={clientes}
        fornecedores={fornecedores}
        contas={contas}
        lancamento={editLancamento}
      />

      <SfLancamentoDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        lancamento={detailLancamento}
        categorias={categorias}
        clientes={clientes}
        fornecedores={fornecedores}
      />

      <SfPagamentoDialog
        open={pagOpen}
        onOpenChange={setPagOpen}
        lancamento={pagLancamento}
        onConfirm={handlePagamento}
      />
    </div>
  );
}
