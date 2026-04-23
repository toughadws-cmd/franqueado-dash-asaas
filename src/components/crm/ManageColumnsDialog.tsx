import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus, GripVertical } from "lucide-react";
import type { CrmColumn, CreateColumnData } from "@/hooks/useCrmColumns";

interface ManageColumnsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: CrmColumn[];
  onCreate: (data: CreateColumnData) => Promise<{ error: any }>;
  onUpdate: (id: string, data: Partial<CreateColumnData>) => Promise<{ error: any }>;
  onDelete: (id: string) => Promise<{ error: any }>;
}

export function ManageColumnsDialog({
  open,
  onOpenChange,
  columns,
  onCreate,
  onUpdate,
  onDelete,
}: ManageColumnsDialogProps) {
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#6366f1");

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await onCreate({ nome: newName.trim(), cor: newColor });
    setNewName("");
    setNewColor("#6366f1");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Gerenciar Colunas</DialogTitle>
          <DialogDescription>Adicione, edite ou remova colunas do Kanban.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {columns.map((col) => (
            <div key={col.id} className="flex items-center gap-2 p-2 rounded bg-muted/50">
              <GripVertical className="h-4 w-4 text-muted-foreground/50" />
              <input
                type="color"
                value={col.cor}
                onChange={(e) => onUpdate(col.id, { cor: e.target.value })}
                className="w-8 h-8 rounded border-0 cursor-pointer"
              />
              <Input
                defaultValue={col.nome}
                onBlur={(e) => {
                  if (e.target.value !== col.nome) {
                    onUpdate(col.id, { nome: e.target.value });
                  }
                }}
                className="flex-1 h-8"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive"
                onClick={() => onDelete(col.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t">
          <input
            type="color"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            className="w-8 h-8 rounded border-0 cursor-pointer"
          />
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nova coluna..."
            className="flex-1 h-8"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button size="sm" onClick={handleAdd} disabled={!newName.trim()}>
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
