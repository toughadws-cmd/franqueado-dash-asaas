import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { School, Plus, Search, Edit, Trash2, MapPin, Phone, Mail } from 'lucide-react';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas, CreateEscolaData, Escola } from '@/hooks/useEscolas';

export default function Escolas() {
  const navigate = useNavigate();
  const { user, loading, isAdmin } = useAuth();
  const { escolas, createEscola, updateEscola, deleteEscola } = useEscolas();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEscola, setEditingEscola] = useState<Escola | null>(null);
  const [formData, setFormData] = useState<CreateEscolaData>({
    nome: '',
    endereco: '',
    telefone: '',
    email: '',
    estado: '',
    regiao: '',
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
    if (!loading && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, loading, isAdmin, navigate]);

  const handleOpenDialog = (escola?: Escola) => {
    if (escola) {
      setEditingEscola(escola);
      setFormData({
        nome: escola.nome,
        endereco: escola.endereco || '',
        telefone: escola.telefone || '',
        email: escola.email || '',
        estado: escola.estado || '',
        regiao: escola.regiao || '',
      });
    } else {
      setEditingEscola(null);
      setFormData({ nome: '', endereco: '', telefone: '', email: '', estado: '', regiao: '' });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingEscola) {
      await updateEscola(editingEscola.id, formData);
    } else {
      await createEscola(formData);
    }
    
    setDialogOpen(false);
    setEditingEscola(null);
    setFormData({ nome: '', endereco: '', telefone: '', email: '', estado: '', regiao: '' });
  };

  const handleToggleAtiva = async (escola: Escola) => {
    await updateEscola(escola.id, { ativa: !escola.ativa });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const filteredEscolas = escolas.filter((e) =>
    e.nome.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <School className="h-8 w-8 text-primary" />
              Escolas
            </h1>
            <p className="text-muted-foreground">
              Gerencie as escolas franqueadas
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 gradient-primary text-white" onClick={() => handleOpenDialog()}>
                <Plus className="h-5 w-5" />
                Nova Escola
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingEscola ? 'Editar Escola' : 'Nova Escola'}
                  </DialogTitle>
                  <DialogDescription>
                    {editingEscola
                      ? 'Atualize as informações da escola.'
                      : 'Preencha os dados para cadastrar uma nova escola.'}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="nome">Nome *</Label>
                    <Input
                      id="nome"
                      value={formData.nome}
                      onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                      placeholder="Nome da escola"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endereco">Endereço</Label>
                    <Input
                      id="endereco"
                      value={formData.endereco}
                      onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                      placeholder="Endereço completo"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="telefone">Telefone</Label>
                      <Input
                        id="telefone"
                        value={formData.telefone}
                        onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                        placeholder="(00) 00000-0000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="email@escola.com"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="estado">Estado (UF)</Label>
                      <Input
                        id="estado"
                        value={formData.estado}
                        onChange={(e) => setFormData({ ...formData, estado: e.target.value.toUpperCase().slice(0, 2) })}
                        placeholder="SP"
                        maxLength={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="regiao">Região</Label>
                      <Input
                        id="regiao"
                        value={formData.regiao}
                        onChange={(e) => setFormData({ ...formData, regiao: e.target.value })}
                        placeholder="Sudeste"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" className="gradient-primary text-white">
                    {editingEscola ? 'Salvar' : 'Cadastrar'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar escola..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Schools Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEscolas.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <School className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">Nenhuma escola encontrada</p>
              </CardContent>
            </Card>
          ) : (
            filteredEscolas.map((escola) => (
              <Card key={escola.id} className="overflow-hidden animate-fade-in">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-primary">
                        <School className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{escola.nome}</CardTitle>
                        <Badge
                          variant={escola.ativa ? 'default' : 'secondary'}
                          className={escola.ativa ? 'gradient-success text-white' : ''}
                        >
                          {escola.ativa ? 'Ativa' : 'Inativa'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {escola.endereco && (
                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{escola.endereco}</span>
                    </div>
                  )}
                  {(escola.regiao || escola.estado) && (
                    <div className="flex flex-wrap gap-2">
                      {escola.regiao && <Badge variant="secondary">{escola.regiao}</Badge>}
                      {escola.estado && <Badge variant="outline">{escola.estado}</Badge>}
                    </div>
                  )}
                  {escola.telefone && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Phone className="h-4 w-4 shrink-0" />
                      <span>{escola.telefone}</span>
                    </div>
                  )}
                  {escola.email && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Mail className="h-4 w-4 shrink-0" />
                      <span className="truncate">{escola.email}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between border-t pt-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={escola.ativa}
                        onCheckedChange={() => handleToggleAtiva(escola)}
                      />
                      <Label className="text-sm">Ativa</Label>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenDialog(escola)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Excluir escola?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta ação não pode ser desfeita. A escola e todas as suas matrículas serão permanentemente removidas.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteEscola(escola.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Excluir
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </MatricloudLayout>
  );
}
