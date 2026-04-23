import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { KanbanCard } from "./KanbanCard";
import type { CrmLead } from "@/hooks/useCrmLeads";
import type { CrmColumn } from "@/hooks/useCrmColumns";

interface KanbanColumnProps {
  column: CrmColumn;
  leads: CrmLead[];
  escolasMap: Record<string, string>;
  profilesMap: Record<string, string>;
  onAddLead: (columnId: string) => void;
  onEditLead: (lead: CrmLead) => void;
  onDropLead: (leadId: string, columnId: string) => void;
}

export function KanbanColumn({
  column,
  leads,
  escolasMap,
  profilesMap,
  onAddLead,
  onEditLead,
  onDropLead,
}: KanbanColumnProps) {
  return (
    <div
      className="flex flex-col w-[300px] min-w-[300px] rounded-lg bg-muted/50 border border-border/40"
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDrop={(e) => {
        e.preventDefault();
        const leadId = e.dataTransfer.getData("leadId");
        if (leadId) onDropLead(leadId, column.id);
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: column.cor }} />
          <h3 className="font-semibold text-sm text-foreground">{column.nome}</h3>
          <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
            {leads.length}
          </span>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onAddLead(column.id)}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Cards */}
      <ScrollArea className="flex-1 max-h-[calc(100vh-260px)]">
        <div className="p-2 space-y-2">
          {leads.map((lead) => (
            <KanbanCard
              key={lead.id}
              lead={lead}
              escolaNome={lead.escola_id ? escolasMap[lead.escola_id] : undefined}
              responsavelNome={lead.responsavel_id ? profilesMap[lead.responsavel_id] : undefined}
              onClick={() => onEditLead(lead)}
            />
          ))}
          {leads.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-8">Nenhum lead</p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
