import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CrmLead, CreateLeadData } from "@/hooks/useCrmLeads";
import type { CrmColumn } from "@/hooks/useCrmColumns";

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: CrmLead | null;
  defaultColumnId?: string;
  columns: CrmColumn[];
  escolas: { id: string; nome: string }[];
  profiles: { user_id: string; nome: string }[];
  onSave: (data: CreateLeadData) => Promise<{ error: any }>;
  onUpdate?: (id: string, data: Partial<CreateLeadData>) => Promise<{ error: any }>;
  onDelete?: (id: string) => Promise<{ error: any }>;
}

export function LeadFormDialog({
  open,
  onOpenChange,
  lead,
  defaultColumnId,
  columns,
  escolas,
  profiles,
  onSave,
  onUpdate,
  onDelete,
}: LeadFormDialogProps) {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [escolaId, setEscolaId] = useState("");
  const [colunaId, setColunaId] = useState("");
  const [responsavelId, setResponsavelId] = useState("");
  const [origem, setOrigem] = useState("manual");
  const [observacoes, setObservacoes] = useState("");
  const [valorEstimado, setValorEstimado] = useState("");
  const [dataFollowup, setDataFollowup] = useState("");
  const [tagsStr, setTagsStr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      setNome(lead.nome);
      setTelefone(lead.telefone || "");
      setEmail(lead.email || "");
      setEscolaId(lead.escola_id || "");
      setColunaId(lead.coluna_id);
      setResponsavelId(lead.responsavel_id || "");
      setOrigem(lead.origem || "manual");
      setObservacoes(lead.observacoes || "");
      setValorEstimado(lead.valor_estimado?.toString() || "");
      setDataFollowup(lead.data_followup || "");
      setTagsStr(lead.tags?.join(", ") || "");
    } else {
      setNome("");
      setTelefone("");
      setEmail("");
      setEscolaId("");
      setColunaId(defaultColumnId || columns[0]?.id || "");
      setResponsavelId("");
      setOrigem("manual");
      setObservacoes("");
      setValorEstimado("");
      setDataFollowup("");
      setTagsStr("");
    }
  }, [lead, defaultColumnId, columns, open]);

  const handleSubmit = async () => {
    if (!nome.trim()) return;
    setSaving(true);

    const data: CreateLeadData = {
      nome: nome.trim(),
      telefone: telefone || undefined,
      email: email || undefined,
      escola_id: escolaId || undefined,
      coluna_id: colunaId,
      responsavel_id: responsavelId || undefined,
      origem,
      observacoes: observacoes || undefined,
      valor_estimado: valorEstimado ? parseFloat(valorEstimado) : undefined,
      data_followup: dataFollowup || undefined,
      tags: tagsStr
        ? tagsStr.split(",").map((t) => t.trim()).filter(Boolean)
        : undefined,
    };

    const result = lead && onUpdate
      ? await onUpdate(lead.id, data)
      : await onSave(data);

    setSaving(false);
    if (!result.error) onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!lead || !onDelete) return;
    setSaving(true);
    const result = await onDelete(lead.id);
    setSaving(false);
    if (!result.error) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lead ? "Editar Lead" : "Novo Lead"}</DialogTitle>
          <DialogDescription>
            {lead ? "Atualize as informações do lead." : "Preencha os dados do novo lead."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Nome *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do lead" maxLength={200} />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(00) 00000-0000" maxLength={50} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@exemplo.com" maxLength={255} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Coluna</Label>
              <Select value={colunaId} onValueChange={setColunaId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {columns.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Escola</Label>
              <Select value={escolaId} onValueChange={setEscolaId}>
                <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma</SelectItem>
                  {escolas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Responsável</Label>
              <Select value={responsavelId} onValueChange={setResponsavelId}>
                <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {profiles.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Origem</Label>
              <Select value={origem} onValueChange={setOrigem}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="api">API</SelectItem>
                  <SelectItem value="website">Website</SelectItem>
                  <SelectItem value="indicacao">Indicação</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Valor Estimado (R$)</Label>
              <Input type="number" value={valorEstimado} onChange={(e) => setValorEstimado(e.target.value)} placeholder="0,00" />
            </div>
            <div>
              <Label>Data Follow-up</Label>
              <Input type="date" value={dataFollowup} onChange={(e) => setDataFollowup(e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Tags (separadas por vírgula)</Label>
            <Input value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} placeholder="urgente, vip, retorno" maxLength={500} />
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Notas sobre o lead..." maxLength={2000} rows={3} />
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {lead && onDelete && (
            <Button variant="destructive" onClick={handleDelete} disabled={saving} className="sm:mr-auto">
              Excluir
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={saving || !nome.trim()}>
            {saving ? "Salvando..." : lead ? "Salvar" : "Criar Lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
