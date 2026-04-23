import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShoppingBag, Plus, Pencil, Trash2, Package, Check, X, Image as ImageIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useLojaProdutos, useLojaResgates, LojaProduto } from '@/hooks/useLoja';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function LojaAdmin() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, dataLoaded } = useAuth();
  const { produtos, loading: prodLoading, createProduto, updateProduto, deleteProduto, uploadImage } = useLojaProdutos();
  const { resgates, loading: resLoading, updateResgateStatus } = useLojaResgates();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduto, setEditingProduto] = useState<LojaProduto | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [pontosCusto, setPontosCusto] = useState('');
  const [estoque, setEstoque] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth', { replace: true });
      return;
    }
    if (!loading && dataLoaded && user && !isAdmin) navigate('/dashboard', { replace: true });
  }, [loading, dataLoaded, user, isAdmin, navigate]);

  const resetForm = () => {
    setNome('');
    setDescricao('');
    setPontosCusto('');
    setEstoque('');
    setImageFile(null);
    setImagePreview(null);
    setEditingProduto(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (produto: LojaProduto) => {
    setEditingProduto(produto);
    setNome(produto.nome);
    setDescricao(produto.descricao || '');
    setPontosCusto(String(produto.pontos_custo));
    setEstoque(produto.estoque !== null ? String(produto.estoque) : '');
    setImagePreview(produto.imagem_url);
    setDialogOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async () => {
    if (!nome.trim() || !pontosCusto) return;
    setSaving(true);

    let imagem_url = editingProduto?.imagem_url || undefined;
    if (imageFile) {
      const url = await uploadImage(imageFile);
      if (url) imagem_url = url;
    }

    const data = {
      nome: nome.trim(),
      descricao: descricao.trim() || undefined,
      imagem_url: imagem_url || undefined,
      pontos_custo: parseInt(pontosCusto),
      estoque: estoque ? parseInt(estoque) : undefined,
    };

    if (editingProduto) {
      await updateProduto(editingProduto.id, data);
    } else {
      await createProduto(data);
    }

    setSaving(false);
    setDialogOpen(false);
    resetForm();
  };

  const pendentes = resgates.filter(r => r.status === 'pendente');

  if (loading || !dataLoaded) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl flex items-center gap-2">
              <ShoppingBag className="h-7 w-7 text-primary" />
              Loja de Pontos
            </h1>
            <p className="text-sm text-muted-foreground">Gerencie produtos e resgates</p>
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
            <TabsTrigger value="resgates" className="gap-1.5">
              <ShoppingBag className="h-4 w-4" />
              Resgates Pendentes ({pendentes.length})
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
                  <motion.div
                    key={produto.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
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
                        <p className="text-lg font-bold text-primary">{produto.pontos_custo.toLocaleString('pt-BR')} pts</p>
                        {produto.estoque !== null && (
                          <p className="text-xs text-muted-foreground">Estoque: {produto.estoque}</p>
                        )}
                        <div className="flex gap-2 pt-1">
                          <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => openEditDialog(produto)}>
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="destructive" className="gap-1">
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Excluir produto</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Deseja excluir "{produto.nome}"? Esta ação não pode ser desfeita.
                                </AlertDialogDescription>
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

          <TabsContent value="resgates" className="mt-4">
            {resLoading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : pendentes.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Check className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">Nenhum resgate pendente.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {pendentes.map((resgate) => (
                  <Card key={resgate.id}>
                    <CardContent className="flex items-center justify-between p-4">
                      <div>
                        <p className="font-medium text-foreground">{resgate.user_nome}</p>
                        <p className="text-sm text-muted-foreground">
                          {resgate.produto_nome} — {resgate.pontos_gastos.toLocaleString('pt-BR')} pts
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(resgate.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => updateResgateStatus(resgate.id, 'enviado')}>
                          <Check className="h-3.5 w-3.5" /> Enviado
                        </Button>
                        <Button size="sm" variant="ghost" className="gap-1 text-destructive" onClick={() => updateResgateStatus(resgate.id, 'cancelado')}>
                          <X className="h-3.5 w-3.5" /> Cancelar
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>{editingProduto ? 'Editar Produto' : 'Novo Produto'}</DialogTitle>
              <DialogDescription>Preencha os dados do produto da loja de pontos.</DialogDescription>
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
                  <Label>Custo em pontos <span className="text-destructive">*</span></Label>
                  <Input
                    type="number"
                    value={pontosCusto}
                    onChange={(e) => setPontosCusto(e.target.value)}
                    placeholder="Ex: 500"
                    min="1"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Estoque</Label>
                  <Input
                    type="number"
                    value={estoque}
                    onChange={(e) => setEstoque(e.target.value)}
                    placeholder="Ilimitado"
                    min="0"
                  />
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
                  <Switch
                    checked={editingProduto.ativo}
                    onCheckedChange={(checked) => setEditingProduto({ ...editingProduto, ativo: checked })}
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave} disabled={!nome.trim() || !pontosCusto || saving}>
                {saving ? 'Salvando...' : editingProduto ? 'Salvar' : 'Criar Produto'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
