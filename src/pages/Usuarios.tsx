import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, Shield, CheckCircle, XCircle, Clock, UserCheck, Key, Eye, EyeOff, Trash2 } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { useUsuarioEscolas } from '@/hooks/useUsuarioEscolas';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface UserProfile {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  escola_id: string | null;
  ativo: boolean;
  aprovado: boolean;
  roles?: { role: string }[];
  escolaIds?: string[];
}

export default function Usuarios() {
  const navigate = useNavigate();
  const { user, loading, isAdmin } = useAuth();
  const { escolas } = useEscolas();
  const { updateUsuarioEscolas, getEscolasForUser } = useUsuarioEscolas();
  const { toast } = useToast();
  
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [newRole, setNewRole] = useState<string>('');
  const [selectedEscolaIds, setSelectedEscolaIds] = useState<string[]>([]);
  const [aprovado, setAprovado] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [approvingBatch, setApprovingBatch] = useState(false);
  const [filterEscola, setFilterEscola] = useState<string>('all');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  // Password reset states
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<UserProfile | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
    if (!loading && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, loading, isAdmin, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin]);

  const fetchUsers = async () => {
    try {
      setLoadingUsers(true);
      const { data: profilesData, error } = await supabase
        .from('profiles')
        .select('*')
        .order('nome');

      if (error) throw error;

      // Fetch roles
      const { data: rolesData } = await supabase.from('user_roles').select('user_id, role');
      const rolesMap = new Map<string, { role: string }[]>();
      rolesData?.forEach(r => {
        const existing = rolesMap.get(r.user_id) || [];
        rolesMap.set(r.user_id, [...existing, { role: r.role }]);
      });

      // Fetch usuario_escolas
      const { data: usuarioEscolasData } = await supabase.from('usuario_escolas').select('user_id, escola_id');
      const escolasMap = new Map<string, string[]>();
      usuarioEscolasData?.forEach(ue => {
        const existing = escolasMap.get(ue.user_id) || [];
        escolasMap.set(ue.user_id, [...existing, ue.escola_id]);
      });

      const formattedUsers: UserProfile[] = (profilesData || []).map(p => ({
        ...p,
        roles: rolesMap.get(p.user_id) || [],
        escolaIds: escolasMap.get(p.user_id) || [],
      }));

      setUsers(formattedUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os usuários.',
        variant: 'destructive',
      });
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleOpenDialog = async (userProfile: UserProfile) => {
    setSelectedUser(userProfile);
    setNewRole(userProfile.roles?.[0]?.role || '');
    setSelectedEscolaIds(userProfile.escolaIds || []);
    setAprovado(userProfile.aprovado);
    setEditNome(userProfile.nome);
    setDialogOpen(true);
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;

    try {
      // Update role
      if (newRole) {
        // First, delete existing roles
        await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', selectedUser.user_id);

        // Then insert new role
        const { error: roleError } = await supabase
          .from('user_roles')
          .insert({
            user_id: selectedUser.user_id,
            role: newRole as 'admin' | 'franqueado' | 'consultor' | 'professor' | 'coordenador_pedagogico' | 'adm',
          });

        if (roleError) throw roleError;
      }

      // Update approval status and name
      const { error: approvalError } = await supabase
        .from('profiles')
        .update({ aprovado, nome: editNome })
        .eq('user_id', selectedUser.user_id);

      if (approvalError) throw approvalError;

      // Update escolas via usuario_escolas
      const { error: escolasError } = await updateUsuarioEscolas(selectedUser.user_id, selectedEscolaIds);
      if (escolasError) throw escolasError;

      toast({
        title: 'Sucesso',
        description: 'Usuário atualizado com sucesso!',
      });

      setDialogOpen(false);
      fetchUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar o usuário.',
        variant: 'destructive',
      });
    }
  };

  const handleEscolaToggle = (escolaId: string, checked: boolean) => {
    if (checked) {
      setSelectedEscolaIds(prev => [...prev, escolaId]);
    } else {
      setSelectedEscolaIds(prev => prev.filter(id => id !== escolaId));
    }
  };

  const handlePendingSelectToggle = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedPendingIds(prev => [...prev, userId]);
    } else {
      setSelectedPendingIds(prev => prev.filter(id => id !== userId));
    }
  };

  const handleSelectAllPending = (checked: boolean) => {
    if (checked) {
      setSelectedPendingIds(pendingUsers.map(u => u.user_id));
    } else {
      setSelectedPendingIds([]);
    }
  };

  const handleApproveBatch = async () => {
    if (selectedPendingIds.length === 0) return;

    try {
      setApprovingBatch(true);
      
      const { error } = await supabase
        .from('profiles')
        .update({ aprovado: true })
        .in('user_id', selectedPendingIds);

      if (error) throw error;

      toast({
        title: 'Sucesso',
        description: `${selectedPendingIds.length} usuário(s) aprovado(s) com sucesso!`,
      });

      setSelectedPendingIds([]);
      fetchUsers();
    } catch (error) {
      console.error('Error approving users:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível aprovar os usuários.',
        variant: 'destructive',
      });
    } finally {
      setApprovingBatch(false);
    }
  };

  const handleOpenPasswordDialog = (userProfile: UserProfile) => {
    setPasswordUser(userProfile);
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setPasswordDialogOpen(true);
  };

  const handleResetPassword = async () => {
    if (!passwordUser) return;

    if (!newPassword || !confirmPassword) {
      toast({
        title: 'Erro',
        description: 'Preencha todos os campos.',
        variant: 'destructive',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: 'Erro',
        description: 'As senhas não coincidem.',
        variant: 'destructive',
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: 'Erro',
        description: 'A senha deve ter pelo menos 6 caracteres.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setResettingPassword(true);
      
      const { data: sessionData } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke('admin-reset-password', {
        body: {
          targetUserId: passwordUser.user_id,
          newPassword: newPassword,
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast({
        title: 'Sucesso',
        description: `Senha de ${passwordUser.nome} alterada com sucesso!`,
      });

      setPasswordDialogOpen(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      console.error('Error resetting password:', error);
      toast({
        title: 'Erro',
        description: error.message || 'Não foi possível alterar a senha.',
        variant: 'destructive',
      });
    } finally {
      setResettingPassword(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      setDeletingInProgress(true);
      const response = await supabase.functions.invoke('admin-delete-user', {
        body: { targetUserId: deletingUser.user_id },
      });
      if (response.error) throw new Error(response.error.message);
      if (response.data?.error) throw new Error(response.data.error);
      toast({ title: 'Sucesso', description: `Usuário ${deletingUser.nome} excluído com sucesso!` });
      setDeleteDialogOpen(false);
      setDeletingUser(null);
      fetchUsers();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast({ title: 'Erro', description: error.message || 'Não foi possível excluir o usuário.', variant: 'destructive' });
    } finally {
      setDeletingInProgress(false);
    }
  };

  const getEscolasNomes = (escolaIds?: string[]) => {
    if (!escolaIds || escolaIds.length === 0) return '-';
    const nomes = escolaIds
      .map(id => escolas.find(e => e.id === id)?.nome)
      .filter(Boolean);
    if (nomes.length === 0) return '-';
    if (nomes.length === 1) return nomes[0];
    return `${nomes.length} escolas`;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesEscola =
      filterEscola === 'all' || (u.escolaIds || []).includes(filterEscola);
    const matchesRole =
      filterRole === 'all' || u.roles?.some((r) => r.role === filterRole);
    return matchesSearch && matchesEscola && matchesRole;
  });

  const pendingUsers = filteredUsers.filter((u) => !u.aprovado);
  const displayedUsers = activeTab === 'pending' ? pendingUsers : filteredUsers;

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'admin':
        return <Badge className="gradient-primary text-white">Administrador</Badge>;
      case 'franqueado':
        return <Badge className="gradient-info text-white">Franqueado</Badge>;
      case 'consultor':
        return <Badge className="gradient-accent text-white">Comercial</Badge>;
      case 'professor':
        return <Badge className="bg-emerald-500 text-white">Professor</Badge>;
      case 'coordenador_pedagogico':
        return <Badge className="bg-teal-600 text-white">Coord. Pedagógico</Badge>;
      case 'adm':
        return <Badge className="bg-amber-500 text-white">ADM</Badge>;
      default:
        return <Badge variant="secondary">Sem perfil</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Users className="h-8 w-8 text-primary" />
              Usuários
            </h1>
            <p className="text-muted-foreground">
              Gerencie os usuários do sistema e seus acessos
            </p>
          </div>
        </div>

        {/* Info Card */}
        <Card className="border-info/50 bg-info/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-info">
              <Shield className="h-5 w-5" />
              Níveis de Acesso
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Badge className="gradient-primary text-white">Administrador</Badge>
                <span className="text-sm text-muted-foreground">Acesso total</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="gradient-info text-white">Franqueado</Badge>
                <span className="text-sm text-muted-foreground">Sua escola + relatórios</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="gradient-accent text-white">Consultor</Badge>
                <span className="text-sm text-muted-foreground">Apenas registrar</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList>
              <TabsTrigger value="all" className="gap-2">
                <Users className="h-4 w-4" />
                Todos os Usuários
                <Badge variant="secondary" className="ml-1">
                  {filteredUsers.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="pending" className="gap-2">
                <Clock className="h-4 w-4" />
                Pendentes de Aprovação
                {pendingUsers.length > 0 && (
                  <Badge variant="destructive" className="ml-1">
                    {pendingUsers.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
            
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative max-w-xs flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar usuário..."
                  className="pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={filterEscola} onValueChange={setFilterEscola}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Escola" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as escolas</SelectItem>
                  {escolas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterRole} onValueChange={setFilterRole}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Perfil" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os perfis</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="franqueado">Franqueado</SelectItem>
                  <SelectItem value="consultor">Comercial</SelectItem>
                  <SelectItem value="professor">Professor</SelectItem>
                  <SelectItem value="coordenador_pedagogico">Coord. Pedagógico</SelectItem>
                  <SelectItem value="adm">ADM</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <TabsContent value="all" className="mt-0">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Perfil</TableHead>
                      <TableHead>Escola</TableHead>
                      <TableHead>Aprovado</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-[140px]">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingUsers ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                        </TableCell>
                      </TableRow>
                    ) : displayedUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          <div className="flex flex-col items-center gap-2 text-muted-foreground">
                            <Users className="h-12 w-12 opacity-50" />
                            <p>Nenhum usuário encontrado</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      displayedUsers.map((userProfile) => (
                        <TableRow key={userProfile.id}>
                          <TableCell className="font-medium">{userProfile.nome}</TableCell>
                          <TableCell>{userProfile.email}</TableCell>
                          <TableCell>{getRoleBadge(userProfile.roles?.[0]?.role)}</TableCell>
                          <TableCell>
                            {getEscolasNomes(userProfile.escolaIds)}
                          </TableCell>
                          <TableCell>
                            {userProfile.aprovado ? (
                              <Badge variant="default" className="gap-1">
                                <CheckCircle className="h-3 w-3" />
                                Sim
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="gap-1">
                                <XCircle className="h-3 w-3" />
                                Não
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={userProfile.ativo ? 'default' : 'secondary'}>
                              {userProfile.ativo ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenDialog(userProfile)}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={() => handleOpenPasswordDialog(userProfile)}
                                title="Alterar Senha"
                              >
                                <Key className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9 text-destructive hover:text-destructive"
                                onClick={() => { setDeletingUser(userProfile); setDeleteDialogOpen(true); }}
                                title="Excluir Usuário"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pending" className="mt-0">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <UserCheck className="h-5 w-5" />
                    Usuários Aguardando Aprovação
                  </CardTitle>
                  {pendingUsers.length > 0 && selectedPendingIds.length > 0 && (
                    <Button
                      size="sm"
                      className="gap-2"
                      onClick={handleApproveBatch}
                      disabled={approvingBatch}
                    >
                      {approvingBatch ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      ) : (
                        <CheckCircle className="h-4 w-4" />
                      )}
                      Aprovar Selecionados ({selectedPendingIds.length})
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {pendingUsers.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                    <CheckCircle className="h-12 w-12 opacity-50" />
                    <p>Nenhum usuário pendente de aprovação</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">
                          <Checkbox
                            checked={
                              pendingUsers.length > 0 &&
                              selectedPendingIds.length === pendingUsers.length
                            }
                            onCheckedChange={handleSelectAllPending}
                            aria-label="Selecionar todos"
                          />
                        </TableHead>
                        <TableHead>Nome</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Perfil</TableHead>
                        <TableHead>Escola</TableHead>
                        <TableHead className="w-[140px]">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingUsers.map((userProfile) => (
                        <TableRow 
                          key={userProfile.id}
                          className={selectedPendingIds.includes(userProfile.user_id) ? 'bg-muted/50' : ''}
                        >
                          <TableCell>
                            <Checkbox
                              checked={selectedPendingIds.includes(userProfile.user_id)}
                              onCheckedChange={(checked) => 
                                handlePendingSelectToggle(userProfile.user_id, checked === true)
                              }
                              aria-label={`Selecionar ${userProfile.nome}`}
                            />
                          </TableCell>
                          <TableCell className="font-medium">{userProfile.nome}</TableCell>
                          <TableCell>{userProfile.email}</TableCell>
                          <TableCell>{getRoleBadge(userProfile.roles?.[0]?.role)}</TableCell>
                          <TableCell>{getEscolasNomes(userProfile.escolaIds)}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-1"
                                onClick={() => handleOpenDialog(userProfile)}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={() => handleOpenPasswordDialog(userProfile)}
                                title="Alterar Senha"
                              >
                                <Key className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9 text-destructive hover:text-destructive"
                                onClick={() => { setDeletingUser(userProfile); setDeleteDialogOpen(true); }}
                                title="Excluir Solicitação"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Usuário</DialogTitle>
              <DialogDescription>
                Atualize o perfil e as escolas vinculadas ao usuário.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={selectedUser?.email || ''} disabled />
              </div>
              <div className="space-y-2">
                <Label>Perfil de Acesso</Label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um perfil" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador</SelectItem>
                    <SelectItem value="franqueado">Franqueado</SelectItem>
                    <SelectItem value="consultor">Comercial</SelectItem>
                    <SelectItem value="pedagogico">Professor</SelectItem>
                    <SelectItem value="coordenador_pedagogico">Coord. Pedagógico</SelectItem>
                    <SelectItem value="adm">ADM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Escolas Vinculadas</Label>
                <ScrollArea className="h-48 rounded-md border p-3">
                  <div className="space-y-3">
                    {escolas.filter(e => e.ativa).map((escola) => (
                      <div key={escola.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`escola-${escola.id}`}
                          checked={selectedEscolaIds.includes(escola.id)}
                          onCheckedChange={(checked) => handleEscolaToggle(escola.id, checked === true)}
                        />
                        <Label htmlFor={`escola-${escola.id}`} className="font-normal cursor-pointer">
                          {escola.nome}
                        </Label>
                      </div>
                    ))}
                    {escolas.filter(e => e.ativa).length === 0 && (
                      <p className="text-sm text-muted-foreground">Nenhuma escola ativa</p>
                    )}
                  </div>
                </ScrollArea>
                {selectedEscolaIds.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {selectedEscolaIds.length} escola(s) selecionada(s)
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Aprovação de Acesso</Label>
                <div className="flex items-center gap-3 rounded-md border p-3">
                  <Checkbox
                    id="aprovado"
                    checked={aprovado}
                    onCheckedChange={(checked) => setAprovado(checked === true)}
                  />
                  <Label htmlFor="aprovado" className="font-normal cursor-pointer flex-1">
                    Usuário aprovado para acessar o sistema
                  </Label>
                  {aprovado ? (
                    <Badge variant="default" className="gap-1">
                      <CheckCircle className="h-3 w-3" />
                      Aprovado
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="gap-1">
                      <XCircle className="h-3 w-3" />
                      Pendente
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Consultores precisam de aprovação para visualizar os dados do dashboard.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleUpdateUser} className="gradient-primary text-white">
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Password Reset Dialog */}
        <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Alterar Senha
              </DialogTitle>
              <DialogDescription>
                Defina uma nova senha para <strong>{passwordUser?.nome}</strong> ({passwordUser?.email})
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="newPassword">Nova Senha</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Digite a nova senha"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmar Senha</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirme a nova senha"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              {newPassword && confirmPassword && newPassword !== confirmPassword && (
                <p className="text-sm text-destructive">As senhas não coincidem.</p>
              )}
              {newPassword && newPassword.length < 6 && (
                <p className="text-sm text-destructive">A senha deve ter pelo menos 6 caracteres.</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPasswordDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                onClick={handleResetPassword} 
                className="gradient-primary text-white"
                disabled={resettingPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword || newPassword.length < 6}
              >
                {resettingPassword ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                ) : (
                  <>
                    <Key className="h-4 w-4 mr-1" />
                    Alterar Senha
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete User Confirmation */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
              <AlertDialogDescription>
                Tem certeza que deseja excluir <strong>{deletingUser?.nome}</strong> ({deletingUser?.email})?
                Esta ação não pode ser desfeita. Todos os dados do usuário serão removidos.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingInProgress}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteUser}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deletingInProgress}
              >
                {deletingInProgress ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                ) : (
                  'Excluir'
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
