import { useState, useEffect } from 'react';
import { Plus, GraduationCap, BookOpen, User, Trash2, DollarSign } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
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
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Escola } from '@/hooks/useEscolas';
import { Livro } from '@/hooks/useLivros';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { DiscountPopover, DescontoInfo } from '@/components/matriculas/DiscountPopover';

interface Profile {
  user_id: string;
  nome: string;
}

interface MatriculaItem {
  id: string;
  livroId: string;
  precoVenda: string;
  desconto?: DescontoInfo;
}

interface BulkEnrollButtonProps {
  escolas: Escola[];
  livros: Livro[];
  onEnroll: (
    escolaId: string,
    dataMatricula: Date,
    consultorId: string,
    matriculas: {
      livroId: string;
      precoVenda: number;
      desconto?: DescontoInfo;
    }[],
    taxaMatricula?: number,
    mensalidade?: number
  ) => Promise<{ error: any }>;
}

const generateId = () => Math.random().toString(36).substring(2, 15);

export function BulkEnrollButton({ escolas, livros, onEnroll }: BulkEnrollButtonProps) {
  const [open, setOpen] = useState(false);
  const [selectedEscola, setSelectedEscola] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedConsultor, setSelectedConsultor] = useState<string>('');
  const [consultores, setConsultores] = useState<Profile[]>([]);
  const [taxaMatricula, setTaxaMatricula] = useState<string>('');
  const [mensalidade, setMensalidade] = useState<string>('');
  const [matriculaItems, setMatriculaItems] = useState<MatriculaItem[]>([
    { id: generateId(), livroId: '', precoVenda: '' }
  ]);
  const [loading, setLoading] = useState(false);

  const activeEscolas = escolas.filter(e => e.ativa);
  const activeLivros = livros.filter(l => l.ativo);

  // Parse optional values
  const taxaMatriculaNum = parseFloat(taxaMatricula.replace(',', '.')) || undefined;
  const mensalidadeNum = parseFloat(mensalidade.replace(',', '.')) || undefined;

  // Fetch consultores linked to selected escola
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!selectedEscola) {
        setConsultores([]);
        setSelectedConsultor('');
        return;
      }

      const { data: escolaUsers } = await supabase
        .from('usuario_escolas')
        .select('user_id')
        .eq('escola_id', selectedEscola);

      if (!escolaUsers || escolaUsers.length === 0) {
        setConsultores([]);
        setSelectedConsultor('');
        return;
      }

      const userIds = escolaUsers.map(eu => eu.user_id);

      const { data } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .eq('ativo', true)
        .in('user_id', userIds)
        .order('nome');

      if (data) {
        setConsultores(data);
        if (selectedConsultor && !data.some(c => c.user_id === selectedConsultor)) {
          setSelectedConsultor('');
        }
      }
    };
    fetchConsultores();
  }, [selectedEscola]);

  const addMatriculaItem = () => {
    if (matriculaItems.length >= 50) return;
    setMatriculaItems([...matriculaItems, { id: generateId(), livroId: '', precoVenda: '' }]);
  };

  const removeMatriculaItem = (id: string) => {
    if (matriculaItems.length <= 1) return;
    setMatriculaItems(matriculaItems.filter(item => item.id !== id));
  };

  const updateMatriculaItem = (id: string, updates: Partial<MatriculaItem>) => {
    setMatriculaItems(matriculaItems.map(item =>
      item.id === id ? { ...item, ...updates } : item
    ));
  };

  const handleDescontoChange = (id: string, desconto: DescontoInfo | undefined) => {
    updateMatriculaItem(id, { desconto });
  };

  // Calculate totals
  const validItems = matriculaItems.filter(item => item.livroId && parseFloat(item.precoVenda.replace(',', '.')) > 0);
  const totalMatriculas = validItems.length;
  const totalValor = validItems.reduce((sum, item) => {
    const preco = parseFloat(item.precoVenda.replace(',', '.')) || 0;
    const precoFinal = item.desconto?.precoFinal ?? preco;
    return sum + precoFinal;
  }, 0);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const canSubmit = selectedEscola && selectedConsultor && totalMatriculas > 0;

  const handleEnroll = async () => {
    if (!canSubmit) return;

    setLoading(true);

    const matriculasData = validItems.map(item => ({
      livroId: item.livroId,
      precoVenda: parseFloat(item.precoVenda.replace(',', '.')) || 0,
      desconto: item.desconto,
    }));

    const { error } = await onEnroll(
      selectedEscola,
      selectedDate,
      selectedConsultor,
      matriculasData,
      taxaMatriculaNum,
      mensalidadeNum
    );

    setLoading(false);

    if (!error) {
      setOpen(false);
      resetForm();
    }
  };

  const resetForm = () => {
    setSelectedEscola('');
    setSelectedDate(new Date());
    setSelectedConsultor('');
    setTaxaMatricula('');
    setMensalidade('');
    setMatriculaItems([{ id: generateId(), livroId: '', precoVenda: '' }]);
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      resetForm();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Button variant="outline" size="lg" className="gap-2 transition-all duration-200">
            <Plus className="h-5 w-5" />
            Matrículas em Massa
          </Button>
        </motion.div>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <motion.div
              initial={{ rotate: -10 }}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 200 }}
            >
              <GraduationCap className="h-5 w-5 text-primary" />
            </motion.div>
            Matrículas em Massa
          </DialogTitle>
          <DialogDescription>
            Registre várias matrículas de uma única vez.
          </DialogDescription>
        </DialogHeader>

        <motion.div
          className="grid gap-4 py-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Global Settings */}
          <div className="grid grid-cols-2 gap-4">
            {/* Escola */}
            <div className="space-y-2">
              <Label>Escola <span className="text-destructive">*</span></Label>
              <Select value={selectedEscola} onValueChange={setSelectedEscola}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma escola" />
                </SelectTrigger>
                <SelectContent>
                  {activeEscolas.map((escola) => (
                    <SelectItem key={escola.id} value={escola.id}>
                      {escola.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Data */}
            <div className="space-y-2">
              <Label>Data da Matrícula</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !selectedDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? (
                      format(selectedDate, "dd/MM/yyyy", { locale: ptBR })
                    ) : (
                      <span>Selecione uma data</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => date && setSelectedDate(date)}
                    locale={ptBR}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Consultor */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Consultor <span className="text-destructive">*</span>
            </Label>
            <Select
              value={selectedConsultor}
              onValueChange={setSelectedConsultor}
              disabled={!selectedEscola}
            >
              <SelectTrigger>
                <SelectValue placeholder={selectedEscola ? "Selecione um consultor" : "Selecione uma escola primeiro"} />
              </SelectTrigger>
              <SelectContent>
                {consultores.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Nenhum consultor vinculado a esta escola
                  </div>
                ) : (
                  consultores.map((consultor) => (
                    <SelectItem key={consultor.user_id} value={consultor.user_id}>
                      {consultor.nome}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Lista de Matrículas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Matrículas
              </Label>
              <span className="text-sm text-muted-foreground">
                {matriculaItems.length}/50
              </span>
            </div>

            <div className="space-y-2">
              {matriculaItems.map((item, index) => {
                const precoNum = parseFloat(item.precoVenda.replace(',', '.')) || 0;

                return (
                  <Card key={item.id} className="border-dashed">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-muted-foreground w-6">
                          #{index + 1}
                        </span>

                        {/* Livro */}
                        <Select
                          value={item.livroId}
                          onValueChange={(value) => updateMatriculaItem(item.id, { livroId: value })}
                        >
                          <SelectTrigger className="flex-1">
                            <SelectValue placeholder="Livro" />
                          </SelectTrigger>
                          <SelectContent>
                            {activeLivros.map((livro) => (
                              <SelectItem key={livro.id} value={livro.id}>
                                {livro.nome}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {/* Preço */}
                        <div className="relative w-32">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={item.precoVenda}
                            onChange={(e) => {
                              updateMatriculaItem(item.id, { precoVenda: e.target.value, desconto: undefined });
                            }}
                            placeholder="0,00"
                            className="pl-10 text-right font-mono"
                          />
                        </div>

                        {/* Desconto */}
                        <DiscountPopover
                          precoOriginal={precoNum || null}
                          desconto={item.desconto}
                          onApply={(d) => handleDescontoChange(item.id, d)}
                          disabled={!precoNum}
                        />

                        {/* Remover */}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => removeMatriculaItem(item.id)}
                          disabled={matriculaItems.length <= 1}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      {item.desconto && (
                        <div className="mt-2 pl-8 text-sm text-green-600">
                          ↳ Preço final: {formatCurrency(item.desconto.precoFinal || 0)}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={addMatriculaItem}
              disabled={matriculaItems.length >= 50}
            >
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Matrícula
            </Button>
          </div>

          <Separator />

          {/* Valores Opcionais */}
          <div className="space-y-3">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Valores Opcionais (aplicados a todas)
            </Label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-sm">Taxa de Matrícula</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={taxaMatricula}
                    onChange={(e) => setTaxaMatricula(e.target.value)}
                    placeholder="0,00"
                    className="pl-10 text-right font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Mensalidade</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={mensalidade}
                    onChange={(e) => setMensalidade(e.target.value)}
                    placeholder="0,00"
                    className="pl-10 text-right font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Resumo */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="h-5 w-5 text-primary" />
                <span className="font-medium">Resumo</span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Matrículas:</span>
                  <span className="ml-2 font-medium">{totalMatriculas}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Total:</span>
                  <span className="ml-2 font-bold text-primary">{formatCurrency(totalValor)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Button
              onClick={handleEnroll}
              disabled={!canSubmit || loading}
            >
              {loading ? 'Lançando...' : `Lançar ${totalMatriculas} Matrícula${totalMatriculas !== 1 ? 's' : ''}`}
            </Button>
          </motion.div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
