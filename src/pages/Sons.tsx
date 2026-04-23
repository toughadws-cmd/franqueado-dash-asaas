import { useState, useRef } from 'react';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { useSons, Son, CreateSonData, UpdateSonData } from '@/hooks/useSons';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Plus, Search, Pencil, Trash2, Volume2, Play, Pause, Upload, Image } from 'lucide-react';

export default function Sons() {
  const { isAdmin, loading: authLoading } = useAuth();
  const { sons, loading, createSon, updateSon, deleteSon, toggleAtivo } = useSons();
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedSon, setSelectedSon] = useState<Son | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    nome: '',
    emoji: '🔊',
    ordem: 0,
    mensagem: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (authLoading) {
    return (
      <MatricloudLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </MatricloudLayout>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const filteredSons = sons.filter(son =>
    son.nome.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePlayPause = (son: Son) => {
    if (playingId === son.id) {
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(son.arquivo_url);
      audioRef.current.onended = () => setPlayingId(null);
      audioRef.current.play();
      setPlayingId(son.id);
    }
  };

  const openCreateDialog = () => {
    setSelectedSon(null);
    setFormData({ nome: '', emoji: '🔊', ordem: sons.length, mensagem: '' });
    setSelectedFile(null);
    setSelectedImage(null);
    setIsDialogOpen(true);
  };

  const openEditDialog = (son: Son) => {
    setSelectedSon(son);
    setFormData({
      nome: son.nome,
      emoji: son.emoji,
      ordem: son.ordem,
      mensagem: son.mensagem || '',
    });
    setSelectedFile(null);
    setSelectedImage(null);
    setIsDialogOpen(true);
  };

  const openDeleteDialog = (son: Son) => {
    setSelectedSon(son);
    setIsDeleteDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.nome.trim()) return;

    setIsSubmitting(true);
    try {
      if (selectedSon) {
        const updateData: UpdateSonData = {
          nome: formData.nome,
          emoji: formData.emoji,
          ordem: formData.ordem,
          mensagem: formData.mensagem || undefined,
        };
        if (selectedFile) {
          updateData.arquivo = selectedFile;
        }
        if (selectedImage) {
          updateData.imagem = selectedImage;
        }
        await updateSon(selectedSon.id, updateData);
      } else {
        if (!selectedFile) return;
        const createData: CreateSonData = {
          nome: formData.nome,
          emoji: formData.emoji,
          arquivo: selectedFile,
          imagem: selectedImage || undefined,
          mensagem: formData.mensagem || undefined,
          ordem: formData.ordem,
        };
        await createSon(createData);
      }
      setIsDialogOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedSon) return;
    await deleteSon(selectedSon.id);
    setIsDeleteDialogOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3'];
      if (!validTypes.includes(file.type)) {
        alert('Formato inválido. Use MP3, WAV ou OGG.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert('Arquivo muito grande. Máximo 5MB.');
        return;
      }
      setSelectedFile(file);
    }
  };
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        alert('Formato inválido. Use JPG, PNG, GIF ou WebP.');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        alert('Imagem muito grande. Máximo 2MB.');
        return;
      }
      setSelectedImage(file);
    }
  };

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Volume2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Gestão de Sons</h1>
              <p className="text-sm text-muted-foreground">
                Gerencie os efeitos sonoros do sistema
              </p>
            </div>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Som
          </Button>
        </div>

        {/* Search */}
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar sons..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle>Sons ({filteredSons.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : filteredSons.length === 0 ? (
              <div className="text-center py-12">
                <Volume2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="font-semibold mb-2">Nenhum som encontrado</h3>
                <p className="text-muted-foreground mb-4">
                  {searchTerm
                    ? 'Tente buscar por outro termo.'
                    : 'Adicione seu primeiro efeito sonoro.'}
                </p>
                {!searchTerm && (
                  <Button onClick={openCreateDialog}>
                    <Plus className="h-4 w-4 mr-2" />
                    Novo Som
                  </Button>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Emoji</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead className="w-24">Áudio</TableHead>
                    <TableHead className="w-20">Ordem</TableHead>
                    <TableHead className="w-20">Ativo</TableHead>
                    <TableHead className="w-24 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSons.map(son => (
                    <TableRow key={son.id}>
                      <TableCell className="text-2xl">{son.emoji}</TableCell>
                      <TableCell className="font-medium">{son.nome}</TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => handlePlayPause(son)}
                        >
                          {playingId === son.id ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>{son.ordem}</TableCell>
                      <TableCell>
                        <Switch
                          checked={son.ativo}
                          onCheckedChange={(checked) => toggleAtivo(son.id, checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(son)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openDeleteDialog(son)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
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
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedSon ? 'Editar Som' : 'Novo Som'}
            </DialogTitle>
            <DialogDescription>
              {selectedSon
                ? 'Atualize as informações do som.'
                : 'Adicione um novo efeito sonoro ao sistema.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label htmlFor="nome">Nome</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Ex: Aplausos"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emoji">Emoji</Label>
                <Input
                  id="emoji"
                  value={formData.emoji}
                  onChange={(e) => setFormData({ ...formData, emoji: e.target.value })}
                  placeholder="🔊"
                  className="text-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ordem">Ordem</Label>
                <Input
                  id="ordem"
                  type="number"
                  value={formData.ordem}
                  onChange={(e) => setFormData({ ...formData, ordem: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mensagem">Mensagem do Popup</Label>
              <Input
                id="mensagem"
                value={formData.mensagem}
                onChange={(e) => setFormData({ ...formData, mensagem: e.target.value })}
                placeholder="Ex: Nova matrícula fechada!"
              />
              <p className="text-xs text-muted-foreground">
                Mensagem exibida na celebração. Deixe em branco para usar a mensagem padrão.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="arquivo">
                Arquivo de Áudio {!selectedSon && <span className="text-destructive">*</span>}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="arquivo"
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/ogg,audio/mp3"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('arquivo')?.click()}
                  className="w-full"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {selectedFile ? selectedFile.name : 'Selecionar áudio'}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Formatos: MP3, WAV, OGG. Máximo: 5MB
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="imagem">Imagem do Popup</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="imagem"
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('imagem')?.click()}
                  className="w-full"
                >
                  <Image className="h-4 w-4 mr-2" />
                  {selectedImage ? selectedImage.name : 'Selecionar imagem'}
                </Button>
              </div>
              {(selectedImage || selectedSon?.imagem_url) && (
                <div className="mt-2 flex items-center gap-2">
                  <img 
                    src={selectedImage ? URL.createObjectURL(selectedImage) : selectedSon?.imagem_url || ''} 
                    alt="Preview" 
                    className="h-16 w-16 object-cover rounded-lg border"
                  />
                  <span className="text-xs text-muted-foreground">Preview da imagem</span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Formatos: JPG, PNG, GIF, WebP. Máximo: 2MB. Deixe em branco para usar o GIF padrão.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.nome.trim() || (!selectedSon && !selectedFile)}
            >
              {isSubmitting ? 'Salvando...' : selectedSon ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir som?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o som "{selectedSon?.nome}"? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MatricloudLayout>
  );
}
