import { useState, useEffect, useMemo } from "react";
import { MatricloudLayout } from "@/components/layout/MatricloudLayout";
import { Button } from "@/components/ui/button";
import { Plus, Settings, Key, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { EscolaSelectorCTA } from "@/components/EscolaSelectorCTA";
import { useCrmColumns } from "@/hooks/useCrmColumns";
import { useCrmLeads, CrmLead } from "@/hooks/useCrmLeads";
import { useCrmWebhookTokens } from "@/hooks/useCrmWebhookTokens";
import { KanbanBoard } from "@/components/crm/KanbanBoard";
import { LeadFormDialog } from "@/components/crm/LeadFormDialog";
import { ManageColumnsDialog } from "@/components/crm/ManageColumnsDialog";
import { WebhookTokensDialog } from "@/components/crm/WebhookTokensDialog";
import { supabase } from "@/integrations/supabase/client";

export default function CRM() {
  const { isAdmin, isFranqueado, escolaIds } = useAuth();
  const { columns, loading: colLoading, createColumn, updateColumn, deleteColumn } = useCrmColumns();
  const { leads, loading: leadsLoading, createLead, updateLead, moveLead, deleteLead } = useCrmLeads();
  const { tokens, createToken, toggleToken, deleteToken } = useCrmWebhookTokens();

  const [leadDialogOpen, setLeadDialogOpen] = useState(false);
  const [columnsDialogOpen, setColumnsDialogOpen] = useState(false);
  const [tokensDialogOpen, setTokensDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLead | null>(null);
  const [defaultColumnId, setDefaultColumnId] = useState<string>("");

  // Load escolas and profiles for selects/display
  const [escolas, setEscolas] = useState<{ id: string; nome: string }[]>([]);
  const [profiles, setProfiles] = useState<{ user_id: string; nome: string }[]>([]);

  useEffect(() => {
    supabase.from("escolas").select("id, nome").eq("ativa", true).order("nome").then(({ data }) => {
      setEscolas((data as { id: string; nome: string }[]) || []);
    });
    supabase.from("profiles").select("user_id, nome").eq("ativo", true).order("nome").then(({ data }) => {
      setProfiles((data as { user_id: string; nome: string }[]) || []);
    });
  }, []);

  const escolasMap = useMemo(() => {
    const m: Record<string, string> = {};
    escolas.forEach((e) => (m[e.id] = e.nome));
    return m;
  }, [escolas]);

  const profilesMap = useMemo(() => {
    const m: Record<string, string> = {};
    profiles.forEach((p) => (m[p.user_id] = p.nome));
    return m;
  }, [profiles]);

  const handleAddLead = (columnId: string) => {
    setEditingLead(null);
    setDefaultColumnId(columnId);
    setLeadDialogOpen(true);
  };

  const handleEditLead = (lead: CrmLead) => {
    setEditingLead(lead);
    setLeadDialogOpen(true);
  };

  const handleDropLead = async (leadId: string, columnId: string) => {
    const colLeads = leads.filter((l) => l.coluna_id === columnId);
    const newOrdem = colLeads.length > 0 ? Math.max(...colLeads.map((l) => l.ordem)) + 1 : 0;
    await moveLead(leadId, columnId, newOrdem);
  };

  const loading = colLoading || leadsLoading;

  return (
    <MatricloudLayout>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">CRM</h1>
            <p className="text-sm text-muted-foreground">Gerencie seus leads no Kanban</p>
          </div>
          <div className="flex items-center gap-2">
            {(isAdmin || isFranqueado) && (
              <>
                <Button variant="outline" size="sm" onClick={() => setTokensDialogOpen(true)}>
                  <Key className="h-4 w-4 mr-1" /> Integrações
                </Button>
                <Button variant="outline" size="sm" onClick={() => setColumnsDialogOpen(true)}>
                  <Settings className="h-4 w-4 mr-1" /> Colunas
                </Button>
              </>
            )}
            <Button
              size="sm"
              onClick={() => handleAddLead(columns[0]?.id || "")}
              disabled={columns.length === 0}
            >
              <Plus className="h-4 w-4 mr-1" /> Novo Lead
            </Button>
          </div>
        </div>

        {/* Liquid Glass CTA for franqueados */}
        {!isAdmin && isFranqueado && escolas.filter(e => escolaIds.includes(e.id)).length > 1 && (
          <EscolaSelectorCTA
            escolas={escolas.filter(e => escolaIds.includes(e.id))}
            selectedId="all"
            onSelect={() => {}}
          />
        )}

        {/* Board */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <KanbanBoard
            columns={columns}
            leads={leads}
            escolasMap={escolasMap}
            profilesMap={profilesMap}
            onAddLead={handleAddLead}
            onEditLead={handleEditLead}
            onDropLead={handleDropLead}
          />
        )}
      </div>

      {/* Dialogs */}
      <LeadFormDialog
        open={leadDialogOpen}
        onOpenChange={setLeadDialogOpen}
        lead={editingLead}
        defaultColumnId={defaultColumnId}
        columns={columns}
        escolas={escolas}
        profiles={profiles}
        onSave={createLead}
        onUpdate={updateLead}
        onDelete={deleteLead}
      />

      {(isAdmin || isFranqueado) && (
        <>
          <ManageColumnsDialog
            open={columnsDialogOpen}
            onOpenChange={setColumnsDialogOpen}
            columns={columns}
            onCreate={createColumn}
            onUpdate={updateColumn}
            onDelete={deleteColumn}
          />
          <WebhookTokensDialog
            open={tokensDialogOpen}
            onOpenChange={setTokensDialogOpen}
            tokens={tokens}
            escolas={isAdmin ? escolas : escolas.filter(e => escolaIds.includes(e.id))}
            escolasMap={escolasMap}
            onCreate={createToken}
            onToggle={toggleToken}
            onDelete={deleteToken}
            isAdmin={isAdmin}
          />
        </>
      )}
    </MatricloudLayout>
  );
}
