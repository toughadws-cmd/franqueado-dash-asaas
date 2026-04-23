import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Plus, Pencil, Trash2, Package, Check, X, Image as ImageIcon, Clock, CheckCircle2, Truck, XCircle, Send } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { usePedidosProdutos, usePedidos, PedidoProduto, Pedido } from '@/hooks/usePedidos';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pendente: { label: 'Pendente', color: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20', icon: Clock },
  aprovado: { label: 'Aprovado', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20', icon: CheckCircle2 },
  enviado: { label: 'Enviado', color: 'bg-violet-500/10 text-violet-600 border-violet-500/20', icon: Truck },
  entregue: { label: 'Entregue', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20', icon: CheckCircle2 },
  cancelado: { label: 'Cancelado', color: 'bg-red-500/10 text-red-600 border-red-500/20', icon: XCircle },
};

const STATUS_ACTIONS: Record<string, { label: string; next: Pedido['status'] }[]> = {
  pendente: [
    { label: 'Aprovar', next: 'aprovado' },
    { label: 'Cancelar', next: 'cancelado' },
  ],
  aprovado: [
    { label: 'Marcar Enviado', next: 'enviado' },
    { label: 'Cancelar', next: 'cancelado' },
  ],
  enviado: [
    { label: 'Marcar Entregue', next: 'entregue' },
  ],
  entregue: [],
  cancelado: [],
};

export default function PedidosAdmin() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, dataLoaded } = useAuth();
  const { produtos, loading: prodLoading, createProduto, updateProduto, deleteProduto, uploadImage } = usePedidosProdutos();
  const { pedidos, loading: pedLoading, updatePedidoStatus } = usePedidos();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduto, setEditingProduto] = useState<PedidoProduto | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [estoque, setEstoque] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Pedidos filters
  const now = new Date();
  const [filterMonth, setFilterMonth] = useState(String(now.getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(now.getFullYear()));
  const [filterStatus, setFilterStatus] = useState('todos');

  useEffect(() => {
    if (!loading && !user) navigate('/auth', { replace: true });
    if (!loading && dataLoaded && user && !isAdmin) navigate('/', { replace: true });
  }, [loading, dataLoaded, user, isAdmin, navigate]);

  const filteredPedidos = useMemo(() => {
    return pedidos.filter(p => {
      const d = new Date(p.created_at);
      if (filterMonth !== 'todos' && d.getMonth() + 1 !== parseInt(filterMonth)) return false;
      if (d.getFullYear() !== parseInt(filterYear)) return false;
      if (filterStatus !== 'todos' && p.status !== filterStatus) return false;
      return true;
    });
  }, [pedidos, filterMonth, filterYear, filterStatus]);

  const resetForm = () => {
    setNome(''); setDescricao(''); setPreco(''); setEstoque('');
    setImageFile(null); setImagePreview(null); setEditingProduto(null);
  };

  const openCreateDialog = () => { resetForm(); setDialogOpen(true); };

  const openEditDialog = (produto: PedidoProduto) => {
    setEditingProduto(produto);
    setNome(produto.nome);
    setDescricao(produto.descricao || '');
    setPreco(String(produto.preco));
    setEstoque(produto.estoque !== null ? String(produto.estoque) : '');
    setImagePreview(produto.imagem_url);
    setDialogOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setImageFile(file); setImagePreview(URL.createObjectURL(file)); }
  };

  const handleSave = async () => {
    if (!nome.trim() || !preco) return;
    setSaving(true);
    let imagem_url = editingProduto?.imagem_url || undefined;
    if (imageFile) {
      const url = await uploadImage(imageFile);
      if (url) imagem_url = url;
    }
    const data: any = {
      nome: nome.trim(),
      descricao: descricao.trim() || undefined,
      imagem_url: imagem_url || undefined,
      preco: parseFloat(preco),
      estoque: estoque ? parseInt(estoque) : undefined,
    };
    if (editingProduto) {
      if (editingProduto.ativo !== undefined) data.ativo = editingProduto.ativo;
      await updateProduto(editingProduto.id, data);
    } else {
      await createProduto(data);
    }
    setSaving(false); setDialogOpen(false); resetForm();
  };

  const pendentes = pedidos.filter(p => p.status === 'pendente');

  if (loading || !dataLoaded) {
    return (
      <DashboardLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl flex items-center gap-2">
              <ShoppingCart className="h-7 w-7 text-primary" />
              Loja de Pedidos — Admin
            </h1>
            <p className="text-sm text-muted-foreground">Gerencie produtos e pedidos</p>
          </div>
          <Button onClick={openCreateDialog} className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Produto
          </Button>
        </div>

        <Tabs defaultValue="produtos">
          <TabsList>
            <TabsTrigger value="produtos" className="gap-1.5">
              <Package className="h-4 w-4" />
              Produtos ({produtos.length})
            </TabsTrigger>
            <TabsTrigger value="pedidos" className="gap-1.5">
              <ShoppingCart className="h-4 w-4" />
              Pedidos {pendentes.length > 0 && <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">{pendentes.length}</Badge>}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="produtos" className="mt-4">
            {prodLoading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : produtos.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Package className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">Nenhum produto cadastrado.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {produtos.map((produto, i) => (
                  <motion.div key={produto.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <Card className={`overflow-hidden ${!produto.ativo ? 'opacity-50' : ''}`}>
                      {produto.imagem_url ? (
                        <div className="aspect-square w-full overflow-hidden bg-muted">
                          <img src={produto.imagem_url} alt={produto.nome} className="h-full w-full object-cover" />
                        </div>
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-muted/50">
                          <Package className="h-12 w-12 text-muted-foreground/20" />
                        </div>
                      )}
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold text-foreground text-sm">{produto.nome}</h3>
                          {!produto.ativo && <Badge variant="secondary" className="text-[10px]">Inativo</Badge>}
                        </div>
                        <p className="text-lg font-bold text-primary">R$ {Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                        {produto.estoque !== null && <p className="text-xs text-muted-foreground">Estoque: {produto.estoque}</p>}
                        <div className="flex gap-2 pt-1">
                          <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => openEditDialog(produto)}>
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="destructive" className="gap-1"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Excluir produto</AlertDialogTitle>
                                <AlertDialogDescription>Deseja excluir "{produto.nome}"? Esta ação não pode ser desfeita.</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteProduto(produto.id)}>Excluir</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="pedidos" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Select value={filterMonth} onValueChange={setFilterMonth}>
                <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos meses</SelectItem>
                  {Array.from({ length: 12 }, (_, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{format(new Date(2024, i), 'MMMM', { locale: ptBR })}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger className="w-[90px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2025, 2026, 2027].map(y => (<SelectItem key={y} value={String(y)}>{y}</SelectItem>))}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos status</SelectItem>
                  {Object.entries(STATUS_CONFIG).map(([key, val]) => (
                    <SelectItem key={key} value={key}>{val.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {pedLoading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : filteredPedidos.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Check className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">Nenhum pedido encontrado.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {filteredPedidos.map((pedido) => {
                  const cfg = STATUS_CONFIG[pedido.status] || STATUS_CONFIG.pendente;
                  const Icon = cfg.icon;
                  const actions = STATUS_ACTIONS[pedido.status] || [];
                  return (
                    <Card key={pedido.id}>
                      <CardContent className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-foreground text-sm">{pedido.produto_nome}</p>
                            <Badge variant="outline" className={`gap-1 text-[10px] ${cfg.color}`}>
                              <Icon className="h-3 w-3" />{cfg.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {pedido.user_nome} {pedido.escola_nome ? `— ${pedido.escola_nome}` : ''}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {pedido.quantidade}x R$ {Number(pedido.preco_unitario).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} = <strong>R$ {Number(pedido.preco_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                          </p>
                          {pedido.observacoes && <p className="text-xs text-muted-foreground italic mt-0.5">"{pedido.observacoes}"</p>}
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {format(new Date(pedido.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                        {actions.length > 0 && (
                          <div className="flex gap-2 shrink-0">
                            {actions.map((action) => (
                              <Button
                                key={action.next}
                                size="sm"
                                variant={action.next === 'cancelado' ? 'ghost' : 'outline'}
                                className={`gap-1 text-xs ${action.next === 'cancelado' ? 'text-destructive' : ''}`}
                                onClick={() => updatePedidoStatus(pedido.id, action.next)}
                              >
                                {action.label}
                              </Button>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Create/Edit Product Dialog */}
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>{editingProduto ? 'Editar Produto' : 'Novo Produto'}</DialogTitle>
              <DialogDescription>Preencha os dados do produto da loja de pedidos.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Nome <span className="text-destructive">*</span></Label>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do produto" />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descrição opcional" rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Preço (R$) <span className="text-destructive">*</span></Label>
                  <Input type="number" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Ex: 49.90" min="0.01" step="0.01" />
                </div>
                <div className="space-y-2">
                  <Label>Estoque</Label>
                  <Input type="number" value={estoque} onChange={(e) => setEstoque(e.target.value)} placeholder="Ilimitado" min="0" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Imagem</Label>
                <div className="flex items-center gap-3">
                  {imagePreview ? (
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border">
                      <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                    </div>
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30">
                      <ImageIcon className="h-6 w-6 text-muted-foreground/40" />
                    </div>
                  )}
                  <Input type="file" accept="image/*" onChange={handleImageChange} className="flex-1" />
                </div>
              </div>
              {editingProduto && (
                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <Label>Produto ativo</Label>
                  <Switch checked={editingProduto.ativo} onCheckedChange={(checked) => setEditingProduto({ ...editingProduto, ativo: checked })} />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave} disabled={!nome.trim() || !preco || saving}>
                {saving ? 'Salvando...' : editingProduto ? 'Salvar' : 'Criar Produto'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
