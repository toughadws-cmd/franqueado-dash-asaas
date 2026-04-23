import { useState, useEffect } from 'react';
import { Target, Copy, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Escola } from '@/hooks/useEscolas';
import { CreateMetaData, MetaWithProgress } from '@/hooks/useMetas';

interface MetaFormDialogProps {
  escolas: Escola[];
  existingMetas: MetaWithProgress[];
  currentMonth: number;
  currentYear: number;
  onSave: (metas: CreateMetaData[]) => Promise<{ error: Error | null }>;
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function MetaFormDialog({
  escolas,
  existingMetas,
  currentMonth,
  currentYear,
  onSave,
}: MetaFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [metaValues, setMetaValues] = useState<Record<string, number>>({});
  const [defaultValue, setDefaultValue] = useState<number>(50);
  const [saving, setSaving] = useState(false);

  // Initialize meta values from existing metas
  useEffect(() => {
    const initialValues: Record<string, number> = {};
    existingMetas.forEach((meta) => {
      initialValues[meta.escola_id] = meta.valor;
    });
    setMetaValues(initialValues);
  }, [existingMetas]);

  const activeEscolas = escolas.filter((e) => e.ativa);

  const handleValueChange = (escolaId: string, value: number) => {
    setMetaValues((prev) => ({
      ...prev,
      [escolaId]: value,
    }));
  };

  const applyToAll = () => {
    const newValues: Record<string, number> = {};
    activeEscolas.forEach((escola) => {
      newValues[escola.id] = defaultValue;
    });
    setMetaValues(newValues);
  };

  const copyFromPreviousMonth = async () => {
    // Calculate previous month
    let prevMonth = currentMonth - 1;
    let prevYear = currentYear;
    if (prevMonth < 1) {
      prevMonth = 12;
      prevYear = currentYear - 1;
    }

    // Find metas from previous month
    const prevMetas = existingMetas.filter(
      (m) => m.mes === prevMonth && m.ano === prevYear
    );

    if (prevMetas.length > 0) {
      const newValues: Record<string, number> = {};
      prevMetas.forEach((meta) => {
        newValues[meta.escola_id] = meta.valor;
      });
      setMetaValues((prev) => ({ ...prev, ...newValues }));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const metasToSave: CreateMetaData[] = Object.entries(metaValues)
        .filter(([_, valor]) => valor > 0)
        .map(([escola_id, valor]) => ({
          escola_id,
          mes: currentMonth,
          ano: currentYear,
          valor,
        }));

      const result = await onSave(metasToSave);
      if (!result.error) {
        setOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const totalMeta = Object.values(metaValues).reduce((sum, v) => sum + (v || 0), 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Target className="h-4 w-4 mr-2" />
          Definir Metas
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Definir Metas - {MONTH_NAMES[currentMonth - 1]} {currentYear}
          </DialogTitle>
          <DialogDescription>
            Defina a meta de matrículas para cada escola. A meta geral será a soma de todas as metas individuais.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-3 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-2">
              <Label htmlFor="defaultValue" className="text-sm whitespace-nowrap">
                Valor padrão:
              </Label>
              <Input
                id="defaultValue"
                type="number"
                value={defaultValue}
                onChange={(e) => setDefaultValue(Number(e.target.value))}
                className="w-24 h-9"
                min={0}
              />
            </div>
            <Button variant="secondary" size="sm" onClick={applyToAll}>
              <Wand2 className="h-4 w-4 mr-2" />
              Aplicar para todas
            </Button>
            <Button variant="outline" size="sm" onClick={copyFromPreviousMonth}>
              <Copy className="h-4 w-4 mr-2" />
              Copiar mês anterior
            </Button>
          </div>

          {/* School list */}
          <div className="space-y-3">
            {activeEscolas.map((escola) => (
              <div
                key={escola.id}
                className="flex items-center justify-between gap-4 p-3 border rounded-lg"
              >
                <span className="font-medium flex-1">{escola.nome}</span>
                <div className="flex items-center gap-2">
                  <Label htmlFor={`meta-${escola.id}`} className="text-sm text-muted-foreground">
                    Meta:
                  </Label>
                  <Input
                    id={`meta-${escola.id}`}
                    type="number"
                    value={metaValues[escola.id] || ''}
                    onChange={(e) => handleValueChange(escola.id, Number(e.target.value))}
                    placeholder="0"
                    className="w-24 h-9 text-right"
                    min={0}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="flex items-center justify-between p-4 bg-primary/10 rounded-lg font-medium">
            <span>Meta Geral (soma)</span>
            <span className="text-xl">{totalMeta} matrículas</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar Metas'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
