import { useMemo, useState } from 'react';
import { Camera, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';

const REQUIRED_AVATAR_PROMPT_VERSION = 1;

function getInitials(name?: string) {
  if (!name) return 'U';
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function ProfilePhotoGate() {
  const { user, profile, dataLoaded, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isOpen = Boolean(
    user &&
      dataLoaded &&
      profile &&
      (profile.avatar_prompt_version ?? 0) < REQUIRED_AVATAR_PROMPT_VERSION
  );

  const displayImage = useMemo(() => previewUrl || profile?.avatar_url || undefined, [previewUrl, profile?.avatar_url]);

  const handleSelectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);

    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);
  };

  const handleSave = async () => {
    if (!user || !profile || !selectedFile) {
      toast({
        title: 'Selecione uma foto',
        description: 'Envie uma imagem para continuar usando o sistema.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);

    try {
      const extension = selectedFile.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${user.id}/avatar.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, selectedFile, { upsert: true, contentType: selectedFile.type });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          avatar_url: publicUrlData.publicUrl,
          avatar_prompt_version: REQUIRED_AVATAR_PROMPT_VERSION,
        })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      await refreshProfile();
      setSelectedFile(null);
      setPreviewUrl(null);
      toast({ title: 'Foto atualizada com sucesso!' });
    } catch (error: any) {
      toast({
        title: 'Erro ao salvar foto',
        description: error.message || 'Não foi possível atualizar sua foto de perfil.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen}>
      <DialogContent
        className="max-w-xl border-border/60 bg-background/95 p-0 shadow-2xl [&>button]:hidden"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <div className="relative overflow-hidden rounded-lg">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.16),transparent_38%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--card)))]" />
          <div className="relative space-y-6 p-6 sm:p-8">
            <DialogHeader className="space-y-3 text-left">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Camera className="h-6 w-6" />
              </div>
              <DialogTitle className="text-2xl">Atualize sua foto de perfil</DialogTitle>
              <DialogDescription className="max-w-lg text-sm leading-6">
                Esta etapa é obrigatória no primeiro acesso após a atualização para padronizar a identificação visual da rede.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col items-center gap-4 rounded-3xl border border-border/50 bg-card/70 p-6 text-center">
              <Avatar className="h-28 w-28 ring-4 ring-primary/15">
                <AvatarImage src={displayImage} alt={profile?.nome || 'Foto de perfil'} />
                <AvatarFallback className="bg-primary/10 text-2xl font-semibold text-primary">
                  {getInitials(profile?.nome)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-lg font-semibold text-foreground">{profile?.nome}</p>
                <p className="text-sm text-muted-foreground">Envie uma imagem nítida para concluir o acesso.</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                <Upload className="h-4 w-4" />
                Escolher foto
                <input type="file" accept="image/*" className="hidden" onChange={handleSelectFile} />
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button onClick={handleSave} disabled={!selectedFile || saving} className="sm:min-w-[180px]">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  'Salvar e continuar'
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}