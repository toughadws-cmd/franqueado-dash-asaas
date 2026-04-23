import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, RefreshCw, Filter, X, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AuditLog {
  id: string;
  tabela: string;
  operacao: 'INSERT' | 'UPDATE' | 'DELETE';
  registro_id: string | null;
  dados_antigos: Record<string, unknown> | null;
  dados_novos: Record<string, unknown> | null;
  user_id: string | null;
  user_email: string | null;
  created_at: string;
}

interface AuditLogFiltersType {
  tabela?: string;
  operacao?: string;
  user_email?: string;
  dataInicio?: string;
  dataFim?: string;
}

const PAGE_SIZE = 50;

const TABELAS = [
  { value: 'matriculas', label: 'Matrículas' },
  { value: 'escolas', label: 'Escolas' },
  { value: 'livros', label: 'Livros' },
  { value: 'metas', label: 'Metas' },
  { value: 'sons', label: 'Sons' },
  { value: 'profiles', label: 'Perfis' },
  { value: 'user_roles', label: 'Papéis' },
  { value: 'usuario_escolas', label: 'Vínculos Escola' },
];

const OPERACOES = [
  { value: 'INSERT', label: 'Criação' },
  { value: 'UPDATE', label: 'Edição' },
  { value: 'DELETE', label: 'Exclusão' },
];

const TABELA_LABELS: Record<string, string> = {
  matriculas: 'Matrículas',
  escolas: 'Escolas',
  livros: 'Livros',
  metas: 'Metas',
  sons: 'Sons',
  profiles: 'Perfis',
  user_roles: 'Papéis',
  usuario_escolas: 'Vínculos',
};

const OPERACAO_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' }> = {
  INSERT: { label: 'Criação', variant: 'default' },
  UPDATE: { label: 'Edição', variant: 'secondary' },
  DELETE: { label: 'Exclusão', variant: 'destructive' },
};

export default function Logs() {
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<AuditLogFiltersType>({});
  const [localFilters, setLocalFilters] = useState<AuditLogFiltersType>({});
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (filters.tabela) {
        query = query.eq('tabela', filters.tabela);
      }
      if (filters.operacao) {
        query = query.eq('operacao', filters.operacao);
      }
      if (filters.user_email) {
        query = query.ilike('user_email', `%${filters.user_email}%`);
      }
      if (filters.dataInicio) {
        query = query.gte('created_at', filters.dataInicio);
      }
      if (filters.dataFim) {
        query = query.lte('created_at', `${filters.dataFim}T23:59:59`);
      }

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      setLogs(data as AuditLog[] || []);
      setTotalCount(count || 0);
    } catch (error) {
      console.error('Erro ao buscar logs:', error);
      toast({
        title: 'Erro ao carregar logs',
        description: 'Não foi possível carregar o histórico de atividades.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [page, filters, toast]);

  useEffect(() => {
    if (isAdmin) {
      fetchLogs();
    }
  }, [fetchLogs, isAdmin]);

  // Redirect non-admins
  useEffect(() => {
    if (!authLoading && !isAdmin) {
      navigate('/dashboard');
    }
  }, [isAdmin, authLoading, navigate]);

  const handleApplyFilters = () => {
    setFilters(localFilters);
    setPage(0);
  };

  const handleClearFilters = () => {
    setLocalFilters({});
    setFilters({});
    setPage(0);
  };

  const hasFilters = Object.values(filters).some(v => v);
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const handleViewDetails = (log: AuditLog) => {
    setSelectedLog(log);
    setDetailsOpen(true);
  };

  const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  };

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isAdmin) {
    return null;
  }

  // Get changed fields for details modal
  const getChangedFields = (log: AuditLog) => {
    const allKeys = new Set([
      ...Object.keys(log.dados_antigos || {}),
      ...Object.keys(log.dados_novos || {}),
    ]);

    return Array.from(allKeys).filter((key) => {
      const oldValue = log.dados_antigos?.[key];
      const newValue = log.dados_novos?.[key];
      return JSON.stringify(oldValue) !== JSON.stringify(newValue);
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <History className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Log de Atividades</h1>
              <p className="text-muted-foreground">
                Histórico de todas as alterações realizadas no sistema
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>

        {/* Filters */}
        <div className="bg-card border rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Filter className="h-4 w-4" />
            Filtros
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tabela">Tabela</Label>
            <Select
                value={localFilters.tabela || 'all'}
                onValueChange={(value) => setLocalFilters({ ...localFilters, tabela: value === 'all' ? undefined : value })}
              >
                <SelectTrigger id="tabela">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {TABELAS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="operacao">Operação</Label>
            <Select
                value={localFilters.operacao || 'all'}
                onValueChange={(value) => setLocalFilters({ ...localFilters, operacao: value === 'all' ? undefined : value })}
              >
                <SelectTrigger id="operacao">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {OPERACOES.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="usuario">Usuário</Label>
              <Input
                id="usuario"
                placeholder="Email ou nome"
                value={localFilters.user_email || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, user_email: e.target.value || undefined })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dataInicio">Data Início</Label>
              <Input
                id="dataInicio"
                type="date"
                value={localFilters.dataInicio || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, dataInicio: e.target.value || undefined })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dataFim">Data Fim</Label>
              <Input
                id="dataFim"
                type="date"
                value={localFilters.dataFim || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, dataFim: e.target.value || undefined })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {hasFilters && (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                <X className="h-4 w-4 mr-1" />
                Limpar
              </Button>
            )}
            <Button size="sm" onClick={handleApplyFilters}>
              Aplicar Filtros
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            Nenhum log encontrado com os filtros aplicados.
          </div>
        ) : (
          <>
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Tabela</TableHead>
                    <TableHead>Operação</TableHead>
                    <TableHead className="w-[100px]">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => {
                    const operacaoConfig = OPERACAO_CONFIG[log.operacao] || { label: log.operacao, variant: 'default' as const };
                    
                    return (
                      <TableRow key={log.id}>
                        <TableCell className="font-mono text-sm">
                          {format(new Date(log.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <span className="truncate max-w-[200px] block">
                            {log.user_email || 'Sistema'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {TABELA_LABELS[log.tabela] || log.tabela}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={operacaoConfig.variant}>
                            {operacaoConfig.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(log)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            Ver
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {totalCount} registro{totalCount !== 1 ? 's' : ''} encontrado{totalCount !== 1 ? 's' : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm">
                  Página {page + 1} de {totalPages || 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}

        {/* Details Modal */}
        <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                Detalhes do Log
                {selectedLog && (
                  <Badge variant={OPERACAO_CONFIG[selectedLog.operacao]?.variant || 'default'}>
                    {OPERACAO_CONFIG[selectedLog.operacao]?.label || selectedLog.operacao}
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>

            {selectedLog && (
              <ScrollArea className="max-h-[60vh]">
                <div className="space-y-6 pr-4">
                  {/* General Info */}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Tabela:</span>
                      <p className="font-medium">{TABELA_LABELS[selectedLog.tabela] || selectedLog.tabela}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Data/Hora:</span>
                      <p className="font-medium">
                        {format(new Date(selectedLog.created_at), "dd/MM/yyyy 'às' HH:mm:ss", { locale: ptBR })}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Usuário:</span>
                      <p className="font-medium">{selectedLog.user_email || 'Sistema'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">ID do Registro:</span>
                      <p className="font-medium font-mono text-xs">{selectedLog.registro_id || '—'}</p>
                    </div>
                  </div>

                  {/* Changes */}
                  {selectedLog.operacao === 'UPDATE' && getChangedFields(selectedLog).length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Campos Alterados</h4>
                      <div className="space-y-2">
                        {getChangedFields(selectedLog).map((field) => (
                          <div
                            key={field}
                            className="bg-muted/50 rounded-lg p-3 space-y-2"
                          >
                            <span className="text-sm font-medium">{field}</span>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="text-muted-foreground text-xs">Anterior:</span>
                                <p className="bg-destructive/10 text-destructive rounded px-2 py-1 mt-1 break-all">
                                  {formatValue(selectedLog.dados_antigos?.[field])}
                                </p>
                              </div>
                              <div>
                                <span className="text-muted-foreground text-xs">Novo:</span>
                                <p className="bg-green-500/10 text-green-700 dark:text-green-400 rounded px-2 py-1 mt-1 break-all">
                                  {formatValue(selectedLog.dados_novos?.[field])}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* New Data for INSERT */}
                  {selectedLog.operacao === 'INSERT' && selectedLog.dados_novos && (
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Dados Criados</h4>
                      <div className="bg-green-500/10 rounded-lg p-3">
                        <pre className="text-xs text-green-700 dark:text-green-400 whitespace-pre-wrap break-all">
                          {JSON.stringify(selectedLog.dados_novos, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}

                  {/* Old Data for DELETE */}
                  {selectedLog.operacao === 'DELETE' && selectedLog.dados_antigos && (
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Dados Excluídos</h4>
                      <div className="bg-destructive/10 rounded-lg p-3">
                        <pre className="text-xs text-destructive whitespace-pre-wrap break-all">
                          {JSON.stringify(selectedLog.dados_antigos, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
