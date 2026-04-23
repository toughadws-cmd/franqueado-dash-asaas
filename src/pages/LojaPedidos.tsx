import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, ArrowLeft, Package, Clock, CheckCircle2, Truck, XCircle, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { usePedidosProdutos, usePedidos, PedidoProduto } from '@/hooks/usePedidos';
import { CloudBackground } from '@/components/ui/cloud-background';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from 'next-themes';
import logoLight from '@/assets/logo.png';
import logoDark from '@/assets/logo-dark.png';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pendente: { label: 'Pendente', color: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20', icon: Clock },
  aprovado: { label: 'Aprovado', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20', icon: CheckCircle2 },
  enviado: { label: 'Enviado', color: 'bg-violet-500/10 text-violet-600 border-violet-500/20', icon: Truck },
  entregue: { label: 'Entregue', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20', icon: CheckCircle2 },
  cancelado: { label: 'Cancelado', color: 'bg-red-500/10 text-red-600 border-red-500/20', icon: XCircle },
};

export default function LojaPedidos() {
  const navigate = useNavigate();
  const { user, loading, dataLoaded, isFranqueado, isAdmin, isAdm } = useAuth();
  const { produtos, loading: prodLoading } = usePedidosProdutos();
  const { pedidos, loading: pedLoading, criarPedido } = usePedidos();
  const { resolvedTheme } = useTheme();
  const logoImg = resolvedTheme === 'dark' ? logoDark : logoLight;

  const [orderDialog, setOrderDialog] = useState<PedidoProduto | null>(null);
  const [quantidade, setQuantidade] = useState(1);
  const [observacoes, setObservacoes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // History filters
  const now = new Date();
  const [filterMonth, setFilterMonth] = useState(String(now.getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(now.getFullYear()));
  const [filterStatus, setFilterStatus] = useState('todos');

  useEffect(() => {
    if (!loading && !user) navigate('/auth', { replace: true });
    if (!loading && dataLoaded && user && !isFranqueado && !isAdmin && !isAdm) navigate('/', { replace: true });
  }, [loading, dataLoaded, user, isFranqueado, isAdmin, isAdm, navigate]);

  const meusPedidos = useMemo(() => {
    if (!user) return [];
    return pedidos
      .filter(p => p.user_id === user.id)
      .filter(p => {
        const d = new Date(p.created_at);
        if (filterMonth !== 'todos' && d.getMonth() + 1 !== parseInt(filterMonth)) return false;
        if (d.getFullYear() !== parseInt(filterYear)) return false;
        if (filterStatus !== 'todos' && p.status !== filterStatus) return false;
        return true;
      });
  }, [pedidos, user, filterMonth, filterYear, filterStatus]);

  const handleOrder = async () => {
    if (!orderDialog) return;
    setSubmitting(true);
    await criarPedido(orderDialog.id, orderDialog.preco, quantidade, observacoes);
    setSubmitting(false);
    setOrderDialog(null);
    setQuantidade(1);
    setObservacoes('');
  };

  if (loading || !dataLoaded) {
    return (
      <div className="min-h-screen bg-background relative flex flex-col">
        <CloudBackground />
        <div className="flex h-64 items-center justify-center relative z-[1]">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  const produtosAtivos = produtos.filter(p => p.ativo);

  return (
    <div className="min-h-screen bg-background relative flex flex-col">
      <CloudBackground />
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/50 bg-background/70 px-4 sm:px-6 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60 relative">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain" loading="eager" fetchPriority="high" />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Painel Inicial</span>
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 relative z-[1]">
        <div className="mx-auto max-w-6xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl flex items-center gap-2">
              <ShoppingCart className="h-7 w-7 text-primary" />
              Loja de Pedidos
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Faça pedidos de produtos com valores em R$</p>
          </div>

          <Tabs defaultValue="loja">
            <TabsList>
              <TabsTrigger value="loja" className="gap-1.5">
                <Package className="h-4 w-4" />
                Loja
              </TabsTrigger>
              <TabsTrigger value="pedidos" className="gap-1.5">
                <Clock className="h-4 w-4" />
                Meus Pedidos
              </TabsTrigger>
            </TabsList>

            <TabsContent value="loja" className="mt-4">
              {prodLoading ? (
                <div className="flex h-32 items-center justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                </div>
              ) : produtosAtivos.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <Package className="h-12 w-12 text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">Nenhum produto disponível no momento.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {produtosAtivos.map((produto, i) => {
                    const outOfStock = produto.estoque !== null && produto.estoque <= 0;
                    return (
                      <motion.div
                        key={produto.id}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                      >
                        <Card className="overflow-hidden h-full flex flex-col">
                          {produto.imagem_url ? (
                            <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                              <img src={produto.imagem_url} alt={produto.nome} className="h-full w-full object-cover transition-transform hover:scale-105" />
                            </div>
                          ) : (
                            <div className="flex aspect-[4/3] w-full items-center justify-center bg-muted/50">
                              <Package className="h-10 w-10 text-muted-foreground/20" />
                            </div>
                          )}
                          <CardContent className="flex flex-1 flex-col p-2.5">
                            <h3 className="font-semibold text-sm text-foreground line-clamp-1">{produto.nome}</h3>
                            {produto.descricao && (
                              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{produto.descricao}</p>
                            )}
                            <div className="mt-auto pt-3 flex items-center justify-between">
                              <span className="text-sm font-bold text-primary">
                                R$ {Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                              {produto.estoque !== null && (
                                <Badge variant={outOfStock ? 'destructive' : 'secondary'} className="text-[10px]">
                                  {outOfStock ? 'Esgotado' : `${produto.estoque} restantes`}
                                </Badge>
                              )}
                            </div>
                            <Button
                              className="mt-2 w-full text-xs h-7"
                              disabled={outOfStock}
                              size="sm"
                              onClick={() => { setOrderDialog(produto); setQuantidade(1); setObservacoes(''); }}
                            >
                              {outOfStock ? 'Esgotado' : 'Fazer Pedido'}
                            </Button>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="pedidos" className="mt-4 space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap gap-2">
                <Select value={filterMonth} onValueChange={setFilterMonth}>
                  <SelectTrigger className="w-[130px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos meses</SelectItem>
                    {Array.from({ length: 12 }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>
                        {format(new Date(2024, i), 'MMMM', { locale: ptBR })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterYear} onValueChange={setFilterYear}>
                  <SelectTrigger className="w-[90px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2025, 2026, 2027].map(y => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-[130px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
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
              ) : meusPedidos.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <ShoppingCart className="h-12 w-12 text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">Nenhum pedido encontrado.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {meusPedidos.map((pedido) => {
                    const cfg = STATUS_CONFIG[pedido.status] || STATUS_CONFIG.pendente;
                    const Icon = cfg.icon;
                    return (
                      <Card key={pedido.id}>
                        <CardContent className="flex items-center gap-4 p-4">
                          {pedido.produto_imagem ? (
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                              <img src={pedido.produto_imagem} alt="" className="h-full w-full object-cover" />
                            </div>
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted/50">
                              <Package className="h-6 w-6 text-muted-foreground/20" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground text-sm">{pedido.produto_nome}</p>
                            <p className="text-xs text-muted-foreground">
                              {pedido.quantidade}x — R$ {Number(pedido.preco_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(pedido.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                          </div>
                          <Badge variant="outline" className={`gap-1 text-[10px] ${cfg.color}`}>
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </Badge>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Order Dialog */}
      <Dialog open={!!orderDialog} onOpenChange={(open) => { if (!open) setOrderDialog(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Pedido</DialogTitle>
          </DialogHeader>
          {orderDialog && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3">
                {orderDialog.imagem_url ? (
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <img src={orderDialog.imagem_url} alt="" className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-muted/50">
                    <Package className="h-8 w-8 text-muted-foreground/20" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-foreground">{orderDialog.nome}</p>
                  <p className="text-sm font-bold text-primary">
                    R$ {Number(orderDialog.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Quantidade</Label>
                <Input
                  type="number"
                  min={1}
                  max={orderDialog.estoque ?? 999}
                  value={quantidade}
                  onChange={(e) => setQuantidade(Math.max(1, parseInt(e.target.value) || 1))}
                />
              </div>

              <div className="space-y-2">
                <Label>Observações (opcional)</Label>
                <Textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Informações adicionais sobre o pedido"
                  rows={2}
                />
              </div>

              <div className="rounded-lg border border-border p-3 bg-muted/30">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total:</span>
                  <span className="font-bold text-foreground">
                    R$ {(Number(orderDialog.preco) * quantidade).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrderDialog(null)}>Cancelar</Button>
            <Button onClick={handleOrder} disabled={submitting}>
              {submitting ? 'Enviando...' : 'Confirmar Pedido'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
