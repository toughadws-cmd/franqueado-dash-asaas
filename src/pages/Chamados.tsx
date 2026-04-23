import { useState, useMemo } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Headphones, Plus, Search, Loader2, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useChamados, type Chamado } from '@/hooks/useChamados';
import { useColaboradoresEscola } from '@/hooks/useColaboradoresEscola';
import { ChamadoCard } from '@/components/chamados/ChamadoCard';
import { ChamadoFormDialog } from '@/components/chamados/ChamadoFormDialog';
import { ChamadoDetailDialog } from '@/components/chamados/ChamadoDetailDialog';

export default function Chamados() {
  const { data: chamados = [], isLoading } = useChamados();
  const { data: colaboradores = [] } = useColaboradoresEscola();

  const [search, setSearch] = useState('');
  const [responsavelFilter, setResponsavelFilter] = useState('all');
  const [solicitanteFilter, setSolicitanteFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Chamado | null>(null);

  const getUsuarioNome = (id: string) =>
    colaboradores.find((c) => c.user_id === id)?.nome || 'Usuário';

  const filtered = useMemo(() => {
    return chamados.filter((c) => {
      if (responsavelFilter !== 'all' && c.responsavel_id !== responsavelFilter) return false;
      if (solicitanteFilter !== 'all' && c.solicitante_id !== solicitanteFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        if (!c.titulo.toLowerCase().includes(s) && !c.descricao.toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [chamados, responsavelFilter, solicitanteFilter, search]);

  const pendentes = filtered.filter((c) => c.status === 'aberto');
  const resolvidos = filtered.filter((c) => c.status === 'concluido');

  // Re-fetch the live chamado on every render so updates after actions reflect.
  const liveSelected = selected ? chamados.find((c) => c.id === selected.id) || selected : null;

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Headphones className="h-6 w-6" /> Chamados / Solicitações
          </h1>
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Registrar Chamado / Solicitação
          </Button>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Para que serve esta área?</AlertTitle>
          <AlertDescription>
            Use Chamados / Solicitações para assuntos internos, administrativos, financeiros e operacionais entre a equipe da unidade.
            Para registros pedagógicos sobre alunos (comportamento, desempenho, ocorrências em aula), utilize a página de{' '}
            <Link to="/pedagogico/feedbacks-alunos" className="font-medium underline underline-offset-2">
              Feedbacks de Alunos
            </Link>.
          </AlertDescription>
        </Alert>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por título ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={responsavelFilter} onValueChange={setResponsavelFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Responsável" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os responsáveis</SelectItem>
              {colaboradores.map((c) => (
                <SelectItem key={c.user_id} value={c.user_id}>
                  {c.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={solicitanteFilter} onValueChange={setSolicitanteFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Solicitante" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os solicitantes</SelectItem>
              {colaboradores.map((c) => (
                <SelectItem key={c.user_id} value={c.user_id}>
                  {c.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs defaultValue="pendentes">
            <TabsList>
              <TabsTrigger value="pendentes">Pendentes ({pendentes.length})</TabsTrigger>
              <TabsTrigger value="resolvidos">Resolvidos ({resolvidos.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="pendentes" className="space-y-3 mt-4">
              {pendentes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhum chamado pendente
                </p>
              ) : (
                pendentes.map((c) => (
                  <ChamadoCard
                    key={c.id}
                    chamado={c}
                    solicitanteNome={getUsuarioNome(c.solicitante_id)}
                    responsavelNome={getUsuarioNome(c.responsavel_id)}
                    onClick={() => setSelected(c)}
                  />
                ))
              )}
            </TabsContent>
            <TabsContent value="resolvidos" className="space-y-3 mt-4">
              {resolvidos.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhum chamado resolvido
                </p>
              ) : (
                resolvidos.map((c) => (
                  <ChamadoCard
                    key={c.id}
                    chamado={c}
                    solicitanteNome={getUsuarioNome(c.solicitante_id)}
                    responsavelNome={getUsuarioNome(c.responsavel_id)}
                    onClick={() => setSelected(c)}
                  />
                ))
              )}
            </TabsContent>
          </Tabs>
        )}

        <ChamadoFormDialog open={formOpen} onOpenChange={setFormOpen} />
        <ChamadoDetailDialog
          open={!!selected}
          onOpenChange={(o) => !o && setSelected(null)}
          chamado={liveSelected}
          getUsuarioNome={getUsuarioNome}
        />
      </div>
    </PedagogicoLayout>
  );
}
