import { Phone, Mail, Building2, User, Calendar, GripVertical, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CrmLead } from "@/hooks/useCrmLeads";
import { format } from "date-fns";

interface KanbanCardProps {
  lead: CrmLead;
  escolaNome?: string;
  responsavelNome?: string;
  onClick: () => void;
}

export function KanbanCard({ lead, escolaNome, responsavelNome, onClick }: KanbanCardProps) {
  return (
    <Card
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("leadId", lead.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onClick}
      className="p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow border-border/60 bg-card space-y-2"
    >
      <div className="flex items-start gap-2">
        <GripVertical className="h-4 w-4 text-muted-foreground/50 mt-0.5 shrink-0" />
        <p className="font-medium text-sm text-foreground leading-tight">{lead.nome}</p>
      </div>

      {(lead.telefone || lead.email) && (
        <div className="space-y-1 pl-6">
          {lead.telefone && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" />
              <span>{lead.telefone}</span>
              <a
                href={`https://wa.me/${lead.telefone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="ml-auto text-green-600 hover:text-green-500 transition-colors"
                title="Abrir no WhatsApp"
              >
                <MessageCircle className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
          {lead.email && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="h-3 w-3" />
              <span className="truncate">{lead.email}</span>
            </div>
          )}
        </div>
      )}

      {escolaNome && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pl-6">
          <Building2 className="h-3 w-3" />
          <span className="truncate">{escolaNome}</span>
        </div>
      )}

      {responsavelNome && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pl-6">
          <User className="h-3 w-3" />
          <span>{responsavelNome}</span>
        </div>
      )}

      {lead.data_followup && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pl-6">
          <Calendar className="h-3 w-3" />
          <span>{format(new Date(lead.data_followup), "dd/MM/yyyy")}</span>
        </div>
      )}

      {lead.valor_estimado != null && lead.valor_estimado > 0 && (
        <p className="text-xs font-semibold text-primary pl-6">
          R$ {lead.valor_estimado.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </p>
      )}

      {lead.tags && lead.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-6">
          {lead.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0">
              {tag}
            </Badge>
          ))}
        </div>
      )}
    </Card>
  );
}
