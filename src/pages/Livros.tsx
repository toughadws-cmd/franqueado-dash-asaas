import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLivros, Livro } from '@/hooks/useLivros';
import { supabase } from '@/integrations/supabase/client';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Pencil, Trash2, Book, Search, Loader2, Users } from 'lucide-react';

interface FormData {
  nome: string;
  descricao: string;
  preco_custo: string;
}

interface LivroWithCount extends Livro {
  matriculas_count: number;
}

export default function Livros() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { livros, loading, createLivro, updateLivro, deleteLivro, fetchLivros } = useLivros();

  const [searchTerm, setSearchTerm] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLivro, setEditingLivro] = useState<Livro | null>(null);
  const [formData, setFormData] = useState<FormData>({ nome: '', descricao: '', preco_custo: '' });
  const [matriculasCounts, setMatriculasCounts] = useState<Record<string, number>>({});
  const [loadingCounts, setLoadingCounts] = useState(true);

  // Fetch matriculas counts per livro
  const fetchMatriculasCounts = async () => {
    try {
      setLoadingCounts(true);
      const { data, error } = await supabase
        .from('matriculas')
        .select('livro_id');

      if (error) throw error;

      const counts: Record<string, number> = {};
      data?.forEach((m) => {
        if (m.livro_id) {
          counts[m.livro_id] = (counts[m.livro_id] || 0) + 1;
        }
      });
      setMatriculasCounts(counts);
    } catch (error) {
      console.error('Error fetching matriculas counts:', error);
    } finally {
      setLoadingCounts(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && user && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, authLoading, isAdmin, navigate]);

  useEffect(() => {
    if (user && isAdmin) {
      fetchMatriculasCounts();
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && user && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, authLoading, isAdmin, navigate]);

  const handleOpenDialog = (livro?: Livro) => {
    if (livro) {
      setEditingLivro(livro);
      setFormData({ 
        nome: livro.nome, 
        descricao: livro.descricao || '',
        preco_custo: livro.preco_custo !== null ? livro.preco_custo.toString().replace('.', ',') : ''
      });
    } else {
      setEditingLivro(null);
      setFormData({ nome: '', descricao: '', preco_custo: '' });
    }
    setDialogOpen(true);
  };

  const parsePrecoCusto = (value: string): number | null => {
    if (!value.trim()) return null;
    const cleaned = value.replace(',', '.').replace(/[^\d.]/g, '');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? null : Math.round(parsed * 100) / 100;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const precoCusto = parsePrecoCusto(formData.preco_custo);
    
    if (editingLivro) {
      await updateLivro(editingLivro.id, { 
        nome: formData.nome, 
        descricao: formData.descricao || null,
        preco_custo: precoCusto
      });
    } else {
      await createLivro(formData.nome, formData.descricao || undefined);
    }
    setDialogOpen(false);
    setEditingLivro(null);
    setFormData({ nome: '', descricao: '', preco_custo: '' });
  };

  const handleToggleAtivo = async (livro: Livro) => {
    await updateLivro(livro.id, { ativo: !livro.ativo });
  };

  const handleDelete = async (id: string) => {
    await deleteLivro(id);
  };

  if (authLoading || loading || loadingCounts) {
    return (
      <MatricloudLayout>
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MatricloudLayout>
    );
  }

  const livrosWithCounts: LivroWithCount[] = livros.map((livro) => ({
    ...livro,
    matriculas_count: matriculasCounts[livro.id] || 0,
  }));

  const filteredLivros = livrosWithCounts.filter((livro) =>
    livro.nome.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalMatriculas = Object.values(matriculasCounts).reduce((sum, count) => sum + count, 0);

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Livros</h1>
            <p className="text-muted-foreground">
              Gerencie os livros disponíveis para matrícula
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{totalMatriculas} matrículas</span>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => handleOpenDialog()} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Novo Livro
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingLivro ? 'Editar Livro' : 'Novo Livro'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="nome">Nome</Label>
                  <Input
                    id="nome"
                    value={formData.nome}
                    onChange={(e) =>
                      setFormData({ ...formData, nome: e.target.value })
                    }
                    placeholder="Nome do livro"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descricao">Descrição</Label>
                  <Textarea
                    id="descricao"
                    value={formData.descricao}
                    onChange={(e) =>
                      setFormData({ ...formData, descricao: e.target.value })
                    }
                    placeholder="Descrição do livro (opcional)"
                    rows={3}
                  />
                </div>
                {editingLivro && (
                  <div className="space-y-2">
                    <Label htmlFor="preco_custo">Preço de Custo (R$)</Label>
                    <Input
                      id="preco_custo"
                      type="text"
                      inputMode="decimal"
                      value={formData.preco_custo}
                      onChange={(e) =>
                        setFormData({ ...formData, preco_custo: e.target.value })
                      }
                      placeholder="0,00"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit">
                    {editingLivro ? 'Salvar' : 'Criar'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar livros..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Book className="h-5 w-5" />
              Lista de Livros
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filteredLivros.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Book className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-muted-foreground">
                  {searchTerm
                    ? 'Nenhum livro encontrado com esse termo.'
                    : 'Nenhum livro cadastrado ainda.'}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead className="hidden md:table-cell">Descrição</TableHead>
                    <TableHead className="w-32 text-right hidden sm:table-cell">Preço Custo</TableHead>
                    <TableHead className="w-32 text-center">Matrículas</TableHead>
                    <TableHead className="w-24 text-center">Ativo</TableHead>
                    <TableHead className="w-28 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLivros.map((livro) => (
                    <TableRow key={livro.id}>
                      <TableCell className="font-medium">{livro.nome}</TableCell>
                      <TableCell className="hidden max-w-xs truncate md:table-cell">
                        {livro.descricao || '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono hidden sm:table-cell">
                        {livro.preco_custo !== null && livro.preco_custo !== undefined
                          ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(livro.preco_custo)
                          : '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={livro.matriculas_count > 0 ? 'default' : 'secondary'}>
                          {livro.matriculas_count}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={livro.ativo}
                          onCheckedChange={() => handleToggleAtivo(livro)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenDialog(livro)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remover Livro</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Tem certeza que deseja remover o livro "{livro.nome}"?
                                  Esta ação não pode ser desfeita.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(livro.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Remover
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </MatricloudLayout>
  );
}
