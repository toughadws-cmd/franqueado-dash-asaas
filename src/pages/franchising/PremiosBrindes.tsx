import { useState, useEffect } from "react";
import { useConquistasPremios, ConquistaPremio } from "@/hooks/useConquistas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Gift, PackageCheck, Clock, Trophy, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export default function PremiosBrindes() {
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());
  const { premios, loading, fetchPremios, marcarEnviado, desmarcarEnviado } = useConquistasPremios(mes, ano);

  const [envioDialogOpen, setEnvioDialogOpen] = useState(false);
  const [selectedPremio, setSelectedPremio] = useState<ConquistaPremio | null>(null);
  const [dataEnvio, setDataEnvio] = useState<Date>(new Date());

  useEffect(() => {
    fetchPremios();
  }, [mes, ano]);

  const total = premios.length;
  const enviados = premios.filter((p) => p.enviado).length;
  const pendentes = total - enviados;

  const handleToggle = (premio: ConquistaPremio, checked: boolean) => {
    if (checked) {
      setSelectedPremio(premio);
      setDataEnvio(new Date());
      setEnvioDialogOpen(true);
    } else {
      handleDesmarcar(premio);
    }
  };

  const handleConfirmarEnvio = async () => {
    if (!selectedPremio) return;
    await marcarEnviado(selectedPremio.id, dataEnvio);
    toast.success(`Brinde "${selectedPremio.brinde}" marcado como enviado`);
    setEnvioDialogOpen(false);
    setSelectedPremio(null);
  };

  const handleDesmarcar = async (premio: ConquistaPremio) => {
    await desmarcarEnviado(premio.id);
    toast.info("Envio desmarcado");
  };

  const anos = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Prêmios e Brindes</h1>
        <p className="text-muted-foreground">Gerencie os brindes conquistados na raspadinha</p>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MESES.map((label, i) => (
              <SelectItem key={i} value={String(i + 1)}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {anos.map((a) => (
              <SelectItem key={a} value={String(a)}>{a}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Cards resumo */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pendentes</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{pendentes}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Enviados</CardTitle>
            <PackageCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{enviados}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabela */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">Carregando...</div>
          ) : premios.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
              <Gift className="h-10 w-10 opacity-40" />
              <p>Nenhum prêmio neste período</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Consultor</TableHead>
                  <TableHead>Escola</TableHead>
                  <TableHead>Brinde</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Enviado em</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {premios.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.user_nome}</TableCell>
                    <TableCell>{p.escola_nome}</TableCell>
                    <TableCell>{p.brinde}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(p.created_at).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-sm">
                      {p.enviado_em
                        ? new Date(p.enviado_em).toLocaleDateString("pt-BR")
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {p.enviado ? (
                        <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700">Enviado</Badge>
                      ) : (
                        <Badge variant="outline" className="border-amber-500 text-amber-600">Pendente</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch
                        checked={p.enviado}
                        onCheckedChange={(checked) => handleToggle(p, checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog de data de envio */}
      <Dialog open={envioDialogOpen} onOpenChange={setEnvioDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Informar data de envio</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Brinde: <strong>{selectedPremio?.brinde}</strong>
            </p>
            <div>
              <label className="text-sm font-medium mb-1 block">Data do envio</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !dataEnvio && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dataEnvio ? format(dataEnvio, "dd/MM/yyyy") : "Selecione a data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dataEnvio}
                    onSelect={(d) => d && setDataEnvio(d)}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnvioDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleConfirmarEnvio}>Confirmar envio</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
