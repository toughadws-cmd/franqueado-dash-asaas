import { useState } from 'react';
import { Pencil, Trash2, TrendingUp, TrendingDown, Medal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { MetaWithProgress } from '@/hooks/useMetas';

interface MetasTableProps {
  metas: MetaWithProgress[];
  onUpdateMeta: (id: string, valor: number) => Promise<{ error: Error | null }>;
  onDeleteMeta: (id: string) => Promise<{ error: Error | null }>;
}

export function MetasTable({ metas, onUpdateMeta, onDeleteMeta }: MetasTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<number>(0);

  const sortedMetas = [...metas].sort((a, b) => b.percentual - a.percentual);

  const handleEdit = (meta: MetaWithProgress) => {
    setEditingId(meta.id);
    setEditValue(meta.valor);
  };

  const handleSave = async (id: string) => {
    await onUpdateMeta(id, editValue);
    setEditingId(null);
  };

  const handleCancel = () => {
    setEditingId(null);
  };

  const getStatusIcon = (percentual: number, index: number) => {
    if (percentual >= 100 && index < 3) {
      return <Medal className="h-5 w-5 text-yellow-500" />;
    }
    if (percentual >= 100) {
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    }
    if (percentual < 50) {
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    }
    return null;
  };

  const getProgressColor = (percentual: number) => {
    if (percentual >= 100) return 'bg-green-500';
    if (percentual >= 75) return 'bg-emerald-500';
    if (percentual >= 50) return 'bg-yellow-500';
    if (percentual >= 25) return 'bg-orange-500';
    return 'bg-red-500';
  };

  if (metas.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Nenhuma meta definida para este período.
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[50px]">#</TableHead>
            <TableHead>Escola</TableHead>
            <TableHead className="text-right w-[100px]">Meta</TableHead>
            <TableHead className="text-right w-[100px]">Realizado</TableHead>
            <TableHead className="w-[200px]">Progresso</TableHead>
            <TableHead className="text-right w-[80px]">%</TableHead>
            <TableHead className="text-right w-[100px]">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedMetas.map((meta, index) => (
            <TableRow key={meta.id}>
              <TableCell className="font-medium">
                <div className="flex items-center gap-2">
                  {index + 1}
                  {getStatusIcon(meta.percentual, index)}
                </div>
              </TableCell>
              <TableCell className="font-medium">{meta.escola_nome}</TableCell>
              <TableCell className="text-right">
                {editingId === meta.id ? (
                  <Input
                    type="number"
                    value={editValue}
                    onChange={(e) => setEditValue(Number(e.target.value))}
                    className="w-20 h-8 text-right"
                    min={0}
                  />
                ) : (
                  meta.valor
                )}
              </TableCell>
              <TableCell className="text-right">{meta.realizado}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress 
                    value={Math.min(meta.percentual, 100)} 
                    className="h-2 flex-1"
                  />
                </div>
              </TableCell>
              <TableCell className="text-right font-semibold">
                <span className={
                  meta.percentual >= 100 
                    ? 'text-green-600 dark:text-green-400' 
                    : meta.percentual >= 50 
                      ? 'text-yellow-600 dark:text-yellow-400' 
                      : 'text-red-600 dark:text-red-400'
                }>
                  {meta.percentual}%
                </span>
              </TableCell>
              <TableCell className="text-right">
                {editingId === meta.id ? (
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={handleCancel}>
                      Cancelar
                    </Button>
                    <Button size="sm" onClick={() => handleSave(meta.id)}>
                      Salvar
                    </Button>
                  </div>
                ) : (
                  <div className="flex justify-end gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(meta)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" className="text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remover meta?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Tem certeza que deseja remover a meta de {meta.escola_nome}?
                            Esta ação não pode ser desfeita.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDeleteMeta(meta.id)}>
                            Remover
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
