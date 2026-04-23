import { useState, useMemo, useEffect } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePlanosPrecos, type PlanoPreco } from '@/hooks/usePlanosPrecos';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useAlunos } from '@/hooks/useAlunos';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { useEscolas } from '@/hooks/useEscolas';
import { motion } from 'framer-motion';
import { Plus, Edit, Trash2, Tag, User } from 'lucide-react';

export default function PlanosPrecos() {
  const { planos, isLoading, createPlano, updatePlano, deletePlano } = usePlanosPrecos();
  const { escolaIds, isAdmin, isFranqueado, isAdm } = useAuth();
  const { hasPermissao } = useEscolaModulos();
  const { alunos } = useAlunos();
  const [escolaFilter, setEscolaFilter] = useState(() =>
    escolaIds?.length ? escolaIds[0] : 'all'
  );
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { escolas } = useEscolas();

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);

  const canAccess = isAdmin || isFranqueado || isAdm || hasPermissao('ver_planos_precos');

  const planosFiltrados = useMemo(() => filterByEscola(planos), [planos, filterByEscola]);
  const planosGerais = planosFiltrados.filter(p => !p.aluno_id);
  const planosIndividuais = planosFiltrados.filter(p => p.aluno_id);
  const alunoMap = useMemo(() => {
    const map = new Map<string, string>();
    alunos.forEach(a => map.set(a.id, a.nome));
    return map;
  }, [alunos]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlanoPreco | null>(null);
  const [form, setForm] = useState({
    nome: '', tipo: 'mensalidade_material' as 'mensalidade_material' | 'all_inclusive',
    valor_mensalidade: '', valor_material: '', valor_parcela_unica: '',
    quantidade_parcelas: '1', ativo: true,
    valor_mensalidade_original: '', valor_material_parcelas: '1',
    dia_vencimento: '', percentual_desconto: '',
  });

  const resetForm = () => setForm({
    nome: '', tipo: 'mensalidade_material', valor_mensalidade: '', valor_material: '',
    valor_parcela_unica: '', quantidade_parcelas: '1', ativo: true,
    valor_mensalidade_original: '', valor_material_parcelas: '1',
    dia_vencimento: '', percentual_desconto: '',
  });

  const openCreate = () => { resetForm(); setEditing(null); setDialogOpen(true); };
  const openEdit = (p: PlanoPreco) => {
    setEditing(p);
    setForm({
      nome: p.nome, tipo: p.tipo,
      valor_mensalidade: String(p.valor_mensalidade || ''),
      valor_material: String(p.valor_material || ''),
      valor_parcela_unica: String(p.valor_parcela_unica || ''),
      quantidade_parcelas: String(p.quantidade_parcelas),
      ativo: p.ativo,
      valor_mensalidade_original: String(p.valor_mensalidade_original || ''),
      valor_material_parcelas: String(p.valor_material_parcelas || 1),
      dia_vencimento: String(p.dia_vencimento || ''),
      percentual_desconto: String(p.percentual_desconto || ''),
    });
    setDialogOpen(true);
  };

  // Auto-calculate discount percentage
  const calcDesconto = () => {
    const original = Number(form.valor_mensalidade_original);
    const bolsa = Number(form.valor_mensalidade);
    if (original > 0 && bolsa > 0 && original > bolsa) {
      return ((1 - bolsa / original) * 100).toFixed(0);
    }
    return '';
  };

  const handleSave = () => {
    if (!form.nome || !escolaIds?.length) return;
    const desconto = calcDesconto();
    const data: any = {
      escola_id: escolaIds[0],
      nome: form.nome,
      tipo: form.tipo,
      valor_mensalidade: form.tipo === 'mensalidade_material' ? Number(form.valor_mensalidade) || null : null,
      valor_material: form.tipo === 'mensalidade_material' ? Number(form.valor_material) || null : null,
      valor_parcela_unica: form.tipo === 'all_inclusive' ? Number(form.valor_parcela_unica) || null : null,
      quantidade_parcelas: Number(form.quantidade_parcelas) || 1,
      ativo: form.ativo,
      valor_mensalidade_original: form.tipo === 'mensalidade_material' ? Number(form.valor_mensalidade_original) || null : null,
      valor_material_parcelas: form.tipo === 'mensalidade_material' ? Number(form.valor_material_parcelas) || 1 : 1,
      dia_vencimento: Number(form.dia_vencimento) || null,
      percentual_desconto: desconto ? Number(desconto) : null,
    };
    if (editing) {
      updatePlano.mutate({ id: editing.id, ...data });
    } else {
      createPlano.mutate(data);
    }
    setDialogOpen(false);
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

  if (!canAccess) {
    return (
      <AdministrativoLayout>
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Você não tem permissão para acessar esta página.</p>
        </div>
      </AdministrativoLayout>
    );
  }

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Planos e Preços</h1>
            <p className="text-muted-foreground text-sm">Gerencie os planos de pagamento da sua escola</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            <Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" /> Novo Plano</Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {planosGerais.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className={`relative ${!p.ativo ? 'opacity-60' : ''}`}>
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-primary" />
                    <CardTitle className="text-base">{p.nome}</CardTitle>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}><Edit className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deletePlano.mutate(p.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Badge variant={p.tipo === 'all_inclusive' ? 'default' : 'secondary'}>
                    {p.tipo === 'all_inclusive' ? 'All Inclusive' : 'Mensalidade + Material'}
                  </Badge>
                  {p.tipo === 'all_inclusive' ? (
                    <p className="text-lg font-bold">R$ {fmt(Number(p.valor_parcela_unica || 0))} <span className="text-sm font-normal text-muted-foreground">em {p.quantidade_parcelas}x</span></p>
                  ) : (
                    <div className="space-y-1 text-sm">
                      {p.valor_mensalidade_original && p.valor_mensalidade_original !== p.valor_mensalidade ? (
                        <>
                          <p className="line-through text-muted-foreground">De: R$ {fmt(Number(p.valor_mensalidade_original))}</p>
                          <p>Mensalidade: <span className="font-semibold text-primary">R$ {fmt(Number(p.valor_mensalidade || 0))}</span></p>
                          {p.percentual_desconto && (
                            <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                              Bolsa {p.percentual_desconto}%
                            </Badge>
                          )}
                        </>
                      ) : (
                        <p>Mensalidade: <span className="font-semibold">R$ {fmt(Number(p.valor_mensalidade || 0))}</span></p>
                      )}
                      <p>Material: <span className="font-semibold">R$ {fmt(Number(p.valor_material || 0))}</span>
                        {p.valor_material_parcelas > 1 && <span className="text-muted-foreground"> ({p.valor_material_parcelas}x)</span>}
                      </p>
                      <p className="text-muted-foreground">{p.quantidade_parcelas}x parcelas</p>
                      {p.dia_vencimento && <p className="text-muted-foreground">Vencimento: dia {p.dia_vencimento}</p>}
                    </div>
                  )}
                  {!p.ativo && <Badge variant="outline" className="text-xs">Inativo</Badge>}
                </CardContent>
              </Card>
            </motion.div>
          ))}
          {planos.length === 0 && !isLoading && (
            <Card className="col-span-full"><CardContent className="py-8 text-center text-muted-foreground">Nenhum plano cadastrado. Clique em "Novo Plano" para começar.</CardContent></Card>
          )}
        </div>

        {planosIndividuais.length > 0 && (
          <>
            <h2 className="text-lg font-semibold mt-2">Planos Individuais</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {planosIndividuais.map((p, i) => (
                <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Card className={`relative border-dashed ${!p.ativo ? 'opacity-60' : ''}`}>
                    <CardHeader className="flex flex-row items-start justify-between pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <User className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate">{p.nome}</CardTitle>
                          <p className="text-xs text-muted-foreground truncate">{alunoMap.get(p.aluno_id!) || 'Aluno'}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}><Edit className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deletePlano.mutate(p.id)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex gap-1.5 flex-wrap">
                        <Badge variant="outline" className="text-xs">Individual</Badge>
                        <Badge variant={p.tipo === 'all_inclusive' ? 'default' : 'secondary'}>
                          {p.tipo === 'all_inclusive' ? 'All Inclusive' : 'Mensalidade + Material'}
                        </Badge>
                      </div>
                      {p.tipo === 'all_inclusive' ? (
                        <p className="text-lg font-bold">R$ {fmt(Number(p.valor_parcela_unica || 0))} <span className="text-sm font-normal text-muted-foreground">em {p.quantidade_parcelas}x</span></p>
                      ) : (
                        <div className="space-y-1 text-sm">
                          {p.valor_mensalidade_original && p.valor_mensalidade_original !== p.valor_mensalidade ? (
                            <>
                              <p className="line-through text-muted-foreground">De: R$ {fmt(Number(p.valor_mensalidade_original))}</p>
                              <p>Mensalidade: <span className="font-semibold text-primary">R$ {fmt(Number(p.valor_mensalidade || 0))}</span></p>
                              {p.percentual_desconto && (
                                <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                                  Bolsa {p.percentual_desconto}%
                                </Badge>
                              )}
                            </>
                          ) : (
                            <p>Mensalidade: <span className="font-semibold">R$ {fmt(Number(p.valor_mensalidade || 0))}</span></p>
                          )}
                          <p>Material: <span className="font-semibold">R$ {fmt(Number(p.valor_material || 0))}</span>
                            {p.valor_material_parcelas > 1 && <span className="text-muted-foreground"> ({p.valor_material_parcelas}x)</span>}
                          </p>
                          <p className="text-muted-foreground">{p.quantidade_parcelas}x parcelas</p>
                          {p.dia_vencimento && <p className="text-muted-foreground">Vencimento: dia {p.dia_vencimento}</p>}
                        </div>
                      )}
                      {!p.ativo && <Badge variant="outline" className="text-xs">Inativo</Badge>}
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{editing ? 'Editar Plano' : 'Novo Plano'}</DialogTitle></DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-auto pr-1">
              <div><Label>Nome do Plano</Label><Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex: Bolsa 50%, All Inclusive" /></div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={(v: any) => setForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mensalidade_material">Mensalidade + Material</SelectItem>
                    <SelectItem value="all_inclusive">All Inclusive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.tipo === 'mensalidade_material' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Valor Original (sem bolsa)</Label><Input type="number" value={form.valor_mensalidade_original} onChange={e => setForm(f => ({ ...f, valor_mensalidade_original: e.target.value }))} placeholder="0.00" /></div>
                    <div><Label>Valor com Bolsa</Label><Input type="number" value={form.valor_mensalidade} onChange={e => setForm(f => ({ ...f, valor_mensalidade: e.target.value }))} placeholder="0.00" /></div>
                  </div>
                  {calcDesconto() && (
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-sm text-emerald-600 font-medium">
                      Bolsa de {calcDesconto()}% de desconto
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Valor Material</Label><Input type="number" value={form.valor_material} onChange={e => setForm(f => ({ ...f, valor_material: e.target.value }))} placeholder="0.00" /></div>
                    <div><Label>Parcelas do Material</Label><Input type="number" value={form.valor_material_parcelas} onChange={e => setForm(f => ({ ...f, valor_material_parcelas: e.target.value }))} min="1" placeholder="1" /></div>
                  </div>
                </>
              ) : (
                <div><Label>Valor Parcela Única</Label><Input type="number" value={form.valor_parcela_unica} onChange={e => setForm(f => ({ ...f, valor_parcela_unica: e.target.value }))} placeholder="0.00" /></div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Quantidade de Parcelas</Label><Input type="number" value={form.quantidade_parcelas} onChange={e => setForm(f => ({ ...f, quantidade_parcelas: e.target.value }))} min="1" /></div>
                <div><Label>Dia de Vencimento <span className="text-xs font-normal text-muted-foreground">(opcional)</span></Label><Input type="number" value={form.dia_vencimento} onChange={e => setForm(f => ({ ...f, dia_vencimento: e.target.value }))} min="1" max="31" placeholder="Definido no cadastro do aluno" /><p className="text-xs text-muted-foreground mt-1">Se vazio, será definido individualmente no cadastro do aluno.</p></div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.ativo} onCheckedChange={v => setForm(f => ({ ...f, ativo: v }))} />
                <Label>Plano ativo</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave}>{editing ? 'Salvar' : 'Criar'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdministrativoLayout>
  );
}
