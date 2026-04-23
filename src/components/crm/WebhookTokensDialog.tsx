import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Copy, Plus, Trash2, Key, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CrmWebhookToken } from "@/hooks/useCrmWebhookTokens";

interface WebhookTokensDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokens: CrmWebhookToken[];
  escolas: { id: string; nome: string }[];
  escolasMap: Record<string, string>;
  onCreate: (escolaId: string, nome: string, isAdmin?: boolean) => Promise<{ error: any }>;
  onToggle: (id: string, ativo: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isAdmin?: boolean;
}

export function WebhookTokensDialog({
  open, onOpenChange, tokens, escolas, escolasMap, onCreate, onToggle, onDelete, isAdmin = false
}: WebhookTokensDialogProps) {
  const [newEscolaId, setNewEscolaId] = useState("");
  const [newNome, setNewNome] = useState("");
  const [newTag, setNewTag] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [creating, setCreating] = useState(false);
  const { toast } = useToast();

  const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crm-webhook`;

  const handleCreate = async () => {
    if (!newEscolaId || !newNome.trim()) return;
    setCreating(true);
    await onCreate(newEscolaId, newNome.trim(), newIsAdmin);
    setNewEscolaId("");
    setNewNome("");
    setNewTag("");
    setNewIsAdmin(false);
    setCreating(false);
  };

  const buildCurl = (token: string, tag?: string, tokenIsAdmin?: boolean) => {
    const body: Record<string, any> = { nome: "Nome do Lead", telefone: "11999999999" };
    if (tag) body.tags = [tag];
    if (tokenIsAdmin) body.escola_id = "<ID_DA_ESCOLA>";
    return `curl -X POST "${webhookUrl}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(body)}'`;
  };

  const copyCurl = (token: string, nome?: string | null, tokenIsAdmin?: boolean) => {
    navigator.clipboard.writeText(buildCurl(token, nome || undefined, tokenIsAdmin));
    toast({ title: "Comando cURL copiado!" });
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    toast({ title: "Token copiado!" });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" /> Tokens de Integração
          </DialogTitle>
          <DialogDescription>
            Gere tokens para receber leads via API. Cada token está vinculado a uma escola. Tokens admin podem criar leads em qualquer escola.
          </DialogDescription>
        </DialogHeader>

        {/* Create new token */}
        <div className="space-y-3 border-b pb-4">
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Escola (padrão)</label>
              <Select value={newEscolaId} onValueChange={setNewEscolaId}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {escolas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Nome / Origem</label>
              <Input
                className="h-9"
                placeholder="Ex: Site, Instagram Ads"
                value={newNome}
                onChange={(e) => setNewNome(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Tag (incluída no cURL)</label>
              <Input
                className="h-9"
                placeholder="Ex: site, instagram, google_ads"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 pb-0.5">
                <Switch checked={newIsAdmin} onCheckedChange={setNewIsAdmin} />
                <label className="text-xs font-medium text-muted-foreground whitespace-nowrap flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Admin
                </label>
              </div>
            )}
            <Button size="sm" onClick={handleCreate} disabled={creating || !newEscolaId || !newNome.trim()}>
              <Plus className="h-4 w-4 mr-1" /> Gerar
            </Button>
          </div>
        </div>

        {/* Token list */}
        <div className="space-y-3">
          {tokens.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhum token criado ainda.</p>
          )}
          {tokens.map((t) => (
            <div key={t.id} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{t.nome || "Sem nome"}</span>
                  <Badge variant={t.ativo ? "default" : "secondary"}>
                    {t.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                  {t.is_admin && (
                    <Badge variant="outline" className="text-amber-600 border-amber-300 flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={t.ativo} onCheckedChange={(val) => onToggle(t.id, val)} />
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onDelete(t.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="text-xs text-muted-foreground">
                Escola{t.is_admin ? " (padrão)" : ""}: <span className="font-medium text-foreground">{escolasMap[t.escola_id] || "—"}</span>
                {t.is_admin && <span className="ml-2 text-amber-600">• Pode criar leads em qualquer escola via campo escola_id</span>}
              </div>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-muted px-2 py-1 rounded flex-1 truncate">{t.token}</code>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => copyToken(t.token)}>
                  <Copy className="h-3 w-3 mr-1" /> Token
                </Button>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground">Exemplo cURL</label>
                  <Button variant="outline" size="sm" className="h-6 text-xs" onClick={() => copyCurl(t.token, t.nome, t.is_admin)}>
                    <Copy className="h-3 w-3 mr-1" /> Copiar
                  </Button>
                </div>
                <pre className="text-[11px] bg-muted p-2 rounded overflow-x-auto whitespace-pre-wrap break-all font-mono text-foreground">
{buildCurl(t.token, t.nome || undefined, t.is_admin)}
                </pre>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
