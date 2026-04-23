import { KanbanColumn } from "./KanbanColumn";
import type { CrmLead } from "@/hooks/useCrmLeads";
import type { CrmColumn } from "@/hooks/useCrmColumns";

interface KanbanBoardProps {
  columns: CrmColumn[];
  leads: CrmLead[];
  escolasMap: Record<string, string>;
  profilesMap: Record<string, string>;
  onAddLead: (columnId: string) => void;
  onEditLead: (lead: CrmLead) => void;
  onDropLead: (leadId: string, columnId: string) => void;
}

export function KanbanBoard({
  columns,
  leads,
  escolasMap,
  profilesMap,
  onAddLead,
  onEditLead,
  onDropLead,
}: KanbanBoardProps) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 min-h-[400px]">
      {columns.map((col) => (
        <KanbanColumn
          key={col.id}
          column={col}
          leads={leads.filter((l) => l.coluna_id === col.id).sort((a, b) => a.ordem - b.ordem)}
          escolasMap={escolasMap}
          profilesMap={profilesMap}
          onAddLead={onAddLead}
          onEditLead={onEditLead}
          onDropLead={onDropLead}
        />
      ))}
    </div>
  );
}
