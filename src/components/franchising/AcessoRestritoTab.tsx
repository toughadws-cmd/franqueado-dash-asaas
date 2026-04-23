import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Unlock, ShieldAlert, DollarSign, CheckCircle2, AlertTriangle, Ban, Bell, X, Settings2 } from 'lucide-react';
import { isTestSchool } from '@/lib/testSchoolUtils';

interface AcessoRestritoTabProps {
  onAdesaoAck?: () => void;
}

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];



interface Assinatura {
  id: string;
  escola_id: string;
  valor_mensalidade: number;
  dia_vencimento: number;
  mes_inicio: number;
}

interface Pagamento {
  id: string;
  escola_id: string;
  mes: number;
  ano: number;
  valor: number;
  data_pagamento: string | null;
  pago: boolean;
}

export function AcessoRestritoTab({ onAdesaoAck }: AcessoRestritoTabProps) {
  const { user } = useAuth();
  const { escolas } = useEscolas();
  const { isModuloAtivo, toggleModulo } = useEscolaModulos();
  const { toast } = useToast();

  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());

  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([]);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [editingValues, setEditingValues] = useState<Record<string, string>>({});
  const [editingDias, setEditingDias] = useState<Record<string, string>>({});
  const [editingMesInicio, setEditingMesInicio] = useState<Record<string, string>>({});
  const [selectedInadimplentes, setSelectedInadimplentes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // Adesao notifications
  interface AdesaoAviso { id: string; escola_id: string; valor_mensal: number | null; data_inicio: string | null; }
  const [adesaoAvisos, setAdesaoAvisos] = useState<AdesaoAviso[]>([]);

  const fetchAdesaoAvisos = async () => {
    const { data } = await supabase
      .from('adesao_status')
      .select('id, escola_id, valor_mensal, data_inicio')
      .eq('status', 'venda_feita')
      .eq('notificacao_vista', false) as any;
    setAdesaoAvisos(data || []);
  };

  useEffect(() => { fetchAdesaoAvisos(); }, []);

  const ackAviso = async (id: string) => {
    await supabase.from('adesao_status').update({ notificacao_vista: true } as any).eq('id', id);
    setAdesaoAvisos(prev => prev.filter(a => a.id !== id));
    onAdesaoAck?.();
  };
  const activeModuleSchools = useMemo(() => {
    return escolas
      .filter(e => e.ativa && !isTestSchool(e.nome))
      .filter(e => isModuloAtivo(e.id, 'pedagogico') || isModuloAtivo(e.id, 'administrativo'))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [escolas, isModuloAtivo]);

  const fetchData = async () => {
    setLoading(true);
    const [assinRes, pagRes] = await Promise.all([
      supabase.from('escola_assinaturas').select('*') as any,
      supabase.from('escola_assinatura_pagamentos').select('*').eq('mes', mes).eq('ano', ano) as any,
    ]);
    if (assinRes.data) setAssinaturas(assinRes.data);
    if (pagRes.data) setPagamentos(pagRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [mes, ano]);

  const getAssinatura = (escolaId: string) => assinaturas.find(a => a.escola_id === escolaId);
  const getPagamento = (escolaId: string) => pagamentos.find(p => p.escola_id === escolaId);

  const saveValorMensalidade = async (escolaId: string) => {
    const valor = parseFloat(editingValues[escolaId] || '0');
    if (isNaN(valor)) return;

    const existing = getAssinatura(escolaId);
    if (existing) {
      await supabase.from('escola_assinaturas').update({ valor_mensalidade: valor, updated_at: new Date().toISOString() } as any).eq('id', existing.id);
    } else {
      await supabase.from('escola_assinaturas').insert({ escola_id: escolaId, valor_mensalidade: valor } as any);
    }
    toast({ title: 'Salvo', description: 'Valor de mensalidade atualizado.' });
    setEditingValues(prev => { const n = { ...prev }; delete n[escolaId]; return n; });
    fetchData();
  };

  const saveDiaVencimento = async (escolaId: string) => {
    const dia = parseInt(editingDias[escolaId] || '10');
    if (isNaN(dia) || dia < 1 || dia > 31) return;

    const existing = getAssinatura(escolaId);
    if (existing) {
      await supabase.from('escola_assinaturas').update({ dia_vencimento: dia, updated_at: new Date().toISOString() } as any).eq('id', existing.id);
    } else {
      await supabase.from('escola_assinaturas').insert({ escola_id: escolaId, dia_vencimento: dia } as any);
    }
    toast({ title: 'Salvo', description: 'Dia de vencimento atualizado.' });
    setEditingDias(prev => { const n = { ...prev }; delete n[escolaId]; return n; });
    fetchData();
  };

  const saveMesInicio = async (escolaId: string) => {
    const m = parseInt(editingMesInicio[escolaId] || '1');
    if (isNaN(m) || m < 1 || m > 12) return;

    const existing = getAssinatura(escolaId);
    if (existing) {
      await supabase.from('escola_assinaturas').update({ mes_inicio: m, updated_at: new Date().toISOString() } as any).eq('id', existing.id);
    } else {
      await supabase.from('escola_assinaturas').insert({ escola_id: escolaId, mes_inicio: m } as any);
    }
    toast({ title: 'Salvo', description: 'Mês de início atualizado.' });
    setEditingMesInicio(prev => { const n = { ...prev }; delete n[escolaId]; return n; });
    fetchData();
  };

  const darBaixa = async (escolaId: string) => {
    const assinatura = getAssinatura(escolaId);
    const valor = assinatura?.valor_mensalidade || 0;
    const existing = getPagamento(escolaId);

    if (existing) {
      await supabase.from('escola_assinatura_pagamentos').update({
        pago: true,
        data_pagamento: new Date().toISOString().split('T')[0],
        valor,
      } as any).eq('id', existing.id);
    } else {
      await supabase.from('escola_assinatura_pagamentos').insert({
        escola_id: escolaId,
        mes,
        ano,
        valor,
        pago: true,
        data_pagamento: new Date().toISOString().split('T')[0],
        created_by: user?.id,
      } as any);
    }
    toast({ title: 'Baixa registrada', description: 'Pagamento confirmado.' });
    fetchData();
  };

  const bloquearEscolas = async (ids: string[]) => {
    for (const id of ids) {
      await supabase.from('escolas').update({ bloqueada: true } as any).eq('id', id);
    }
    toast({ title: 'Escolas bloqueadas', description: `${ids.length} escola(s) bloqueada(s).` });
    setSelectedInadimplentes(new Set());
    fetchData();
  };

  const desbloquearEscola = async (id: string) => {
    await supabase.from('escolas').update({ bloqueada: false } as any).eq('id', id);
    toast({ title: 'Escola desbloqueada', description: 'Acesso restaurado.' });
    fetchData();
  };

  const getStatus = (escolaId: string): 'pago' | 'pendente' | 'atrasado' | 'bloqueada' | 'nao_iniciado' => {
    const escola = escolas.find(e => e.id === escolaId);
    if ((escola as any)?.bloqueada) return 'bloqueada';
    const assinatura = getAssinatura(escolaId);
    const mesInicio = assinatura?.mes_inicio || 1;
    if (mes < mesInicio) return 'nao_iniciado';
    const pag = getPagamento(escolaId);
    if (pag?.pago) return 'pago';
    const dia = assinatura?.dia_vencimento || 10;
    const vencimento = new Date(ano, mes - 1, dia);
    if (now > vencimento) return 'atrasado';
    return 'pendente';
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'pago': return <Badge className="bg-green-500/15 text-green-600 dark:text-green-400 gap-1"><CheckCircle2 className="h-3 w-3" />Pago</Badge>;
      case 'atrasado': return <Badge className="bg-red-500/15 text-red-600 dark:text-red-400 gap-1"><AlertTriangle className="h-3 w-3" />Atrasado</Badge>;
      case 'bloqueada': return <Badge className="bg-gray-500/15 text-gray-600 dark:text-gray-400 gap-1"><Ban className="h-3 w-3" />Bloqueada</Badge>;
      case 'nao_iniciado': return <Badge className="bg-muted text-muted-foreground gap-1">Não iniciado</Badge>;
      default: return <Badge className="bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 gap-1"><DollarSign className="h-3 w-3" />Pendente</Badge>;
    }
  };

  // Totals
  const totalEsperado = activeModuleSchools.reduce((sum, e) => {
    const a = getAssinatura(e.id);
    const mesInicio = a?.mes_inicio || 1;
    if (mes < mesInicio) return sum;
    return sum + (a?.valor_mensalidade || 0);
  }, 0);

  const totalRecebido = pagamentos.filter(p => p.pago).reduce((sum, p) => sum + p.valor, 0);

  // Inadimplentes
  const inadimplentes = activeModuleSchools.filter(e => {
    const status = getStatus(e.id);
    return status === 'atrasado' || status === 'bloqueada';
  });

  const anos = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];


  return (
    <div className="space-y-6">
      {/* Adesao Notifications */}
      {adesaoAvisos.length > 0 && (
        <Card className="border-yellow-500/40">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-yellow-600" />
              Avisos de Adesão ({adesaoAvisos.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {adesaoAvisos.map(aviso => {
              const escolaNome = escolas.find(e => e.id === aviso.escola_id)?.nome || 'Escola';
              const dataFormatada = aviso.data_inicio ? aviso.data_inicio.split('-').reverse().join('/') : '—';
              return (
                <div key={aviso.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                  <p className="text-sm text-foreground">
                    <span className="font-semibold">{escolaNome}</span> informou venda — R$ {aviso.valor_mensal?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}/mês — Início {dataFormatada}
                  </p>
                  <Button size="sm" variant="outline" className="shrink-0 gap-1" onClick={() => ackAviso(aviso.id)}>
                    <CheckCircle2 className="h-3 w-3" /> OK
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue placeholder="Mês" />
          </SelectTrigger>
          <SelectContent>
            {MESES.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
          <SelectTrigger className="h-9 w-[120px]">
            <SelectValue placeholder="Ano" />
          </SelectTrigger>
          <SelectContent>
            {anos.map(a => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Totals */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Receita esperada</p>
              <p className="text-xl font-bold text-foreground">R$ {totalEsperado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Recebido</p>
              <p className="text-xl font-bold text-foreground">R$ {totalRecebido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Schools Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Escolas com módulos ativos</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escola</TableHead>
                <TableHead className="w-36">Mensalidade (R$)</TableHead>
                <TableHead className="w-32">Vencimento</TableHead>
                <TableHead className="w-28">Início cobr.</TableHead>
                <TableHead className="w-28">Status</TableHead>
                <TableHead className="w-28">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeModuleSchools.map(escola => {
                const assinatura = getAssinatura(escola.id);
                const status = getStatus(escola.id);
                const isEditing = editingValues[escola.id] !== undefined;
                const dia = assinatura?.dia_vencimento || 10;
                const mesInicio = assinatura?.mes_inicio || 1;
                const mesExibido = mes < mesInicio ? mesInicio : mes;
                return (
                  <TableRow key={escola.id}>
                    <TableCell className="font-medium">{escola.nome}</TableCell>
                    <TableCell>
                      {isEditing ? (
                        <div className="flex gap-1">
                          <Input
                            type="number"
                            className="h-8 w-24"
                            value={editingValues[escola.id]}
                            onChange={(e) => setEditingValues(prev => ({ ...prev, [escola.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && saveValorMensalidade(escola.id)}
                          />
                          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => saveValorMensalidade(escola.id)}>✓</Button>
                        </div>
                      ) : (
                        <button
                          className="text-left hover:underline"
                          onClick={() => setEditingValues(prev => ({ ...prev, [escola.id]: String(assinatura?.valor_mensalidade || 0) }))}
                        >
                          {assinatura ? `R$ ${assinatura.valor_mensalidade.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'Definir'}
                        </button>
                      )}
                    </TableCell>
                    <TableCell>
                      {editingDias[escola.id] !== undefined ? (
                        <div className="flex gap-1">
                          <Input
                            type="number"
                            min={1}
                            max={31}
                            className="h-8 w-16"
                            value={editingDias[escola.id]}
                            onChange={(e) => setEditingDias(prev => ({ ...prev, [escola.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && saveDiaVencimento(escola.id)}
                          />
                          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => saveDiaVencimento(escola.id)}>✓</Button>
                        </div>
                      ) : (
                        <button
                          className="text-left hover:underline"
                          onClick={() => setEditingDias(prev => ({ ...prev, [escola.id]: String(dia) }))}
                        >
                          {String(dia).padStart(2, '0')}/{String(mesExibido).padStart(2, '0')}/{ano}
                        </button>
                      )}
                    </TableCell>
                    <TableCell>
                      {editingMesInicio[escola.id] !== undefined ? (
                        <div className="flex gap-1">
                          <Select value={editingMesInicio[escola.id]} onValueChange={(v) => { setEditingMesInicio(prev => ({ ...prev, [escola.id]: v })); }}>
                            <SelectTrigger className="h-8 w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {MESES.map((m, i) => (
                                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => saveMesInicio(escola.id)}>✓</Button>
                        </div>
                      ) : (
                        <button
                          className="text-left hover:underline text-sm"
                          onClick={() => setEditingMesInicio(prev => ({ ...prev, [escola.id]: String(assinatura?.mes_inicio || 1) }))}
                        >
                          {MESES[(assinatura?.mes_inicio || 1) - 1]}
                        </button>
                      )}
                    </TableCell>
                    <TableCell>{statusBadge(status)}</TableCell>
                    <TableCell>
                      {status === 'pago' ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : status === 'bloqueada' ? (
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => desbloquearEscola(escola.id)}>
                          <Unlock className="h-3 w-3" /> Desbloquear
                        </Button>
                      ) : (
                        <Button size="sm" variant="default" className="h-7 text-xs gap-1" onClick={() => darBaixa(escola.id)}>
                          <CheckCircle2 className="h-3 w-3" /> Dar baixa
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {activeModuleSchools.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhuma escola com módulos ativos
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Inadimplentes Panel */}
      {inadimplentes.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Escolas Inadimplentes ({inadimplentes.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="destructive"
                className="gap-1"
                disabled={selectedInadimplentes.size === 0}
                onClick={() => bloquearEscolas(Array.from(selectedInadimplentes))}
              >
                <Ban className="h-3.5 w-3.5" />
                Bloquear selecionadas ({selectedInadimplentes.size})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const nonBlocked = inadimplentes.filter(e => !(e as any).bloqueada).map(e => e.id);
                  setSelectedInadimplentes(new Set(nonBlocked));
                }}
              >
                Selecionar todas
              </Button>
            </div>
            <div className="space-y-1.5">
              {inadimplentes.map(escola => {
                const status = getStatus(escola.id);
                const isBloqueada = status === 'bloqueada';
                return (
                  <div key={escola.id} className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
                    {!isBloqueada && (
                      <Checkbox
                        checked={selectedInadimplentes.has(escola.id)}
                        onCheckedChange={(checked) => {
                          setSelectedInadimplentes(prev => {
                            const next = new Set(prev);
                            if (checked) next.add(escola.id); else next.delete(escola.id);
                            return next;
                          });
                        }}
                      />
                    )}
                    <span className="flex-1 text-sm font-medium">{escola.nome}</span>
                    {statusBadge(status)}
                    {isBloqueada && (
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => desbloquearEscola(escola.id)}>
                        <Unlock className="h-3 w-3" /> Desbloquear
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      {/* Escolas e Funções — Feature Flags */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings2 className="h-5 w-5 text-primary" />
            Escolas e Funções
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Controle quais módulos estão liberados para cada unidade. Por padrão, todos os módulos ficam bloqueados até serem habilitados manualmente.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escola</TableHead>
                <TableHead className="text-center w-40">Pedagógico</TableHead>
                <TableHead className="text-center w-40">Administrativo</TableHead>
                <TableHead className="text-center w-40">Profissionalizante</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {escolas
                .filter((e) => e.ativa && !isTestSchool(e.nome))
                .sort((a, b) => a.nome.localeCompare(b.nome))
                .map((escola) => (
                  <TableRow key={escola.id}>
                    <TableCell className="font-medium">{escola.nome}</TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={isModuloAtivo(escola.id, 'pedagogico')}
                        onCheckedChange={(checked) => toggleModulo(escola.id, 'pedagogico', checked)}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={isModuloAtivo(escola.id, 'administrativo')}
                        onCheckedChange={(checked) => toggleModulo(escola.id, 'administrativo', checked)}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={isModuloAtivo(escola.id, 'profissionalizante')}
                        onCheckedChange={(checked) => toggleModulo(escola.id, 'profissionalizante', checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
