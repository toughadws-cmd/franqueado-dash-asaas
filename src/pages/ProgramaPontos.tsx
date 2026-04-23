import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, ArrowUpRight, ArrowDownRight, ShoppingBag, ArrowLeft, Gift, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { usePontos, getCategoryLabel, getCategoryColors, getCategory, FranqueadoCategoria } from '@/hooks/usePontos';
import { useLojaProdutos, useLojaResgates } from '@/hooks/useLoja';
import { PontosCard } from '@/components/pontos/PontosCard';
import { LojaProdutosGrid } from '@/components/pontos/LojaProdutosGrid';
import { CategoryUpgradeCelebration } from '@/components/pontos/CategoryUpgradeCelebration';
import { CloudBackground } from '@/components/ui/cloud-background';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from 'next-themes';
import logoLight from '@/assets/logo.png';
import logoDark from '@/assets/logo-dark.png';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { fireCelebrationConfetti } from '@/lib/confetti';

const CATEGORY_INFO = [
  { cat: 'silver' as const, min: 900, max: 1620, label: 'Silver', description: '30 a 54 matrículas no semestre' },
  { cat: 'black' as const, min: 1621, max: 3420, label: 'Black', description: '55 a 114 matrículas no semestre' },
  { cat: 'infinity' as const, min: 3421, max: null, label: 'Infinity', description: '115+ matrículas no semestre' },
];

interface Doacao {
  id: string;
  titulo: string;
  pontos: number;
}

export default function ProgramaPontos() {
  const navigate = useNavigate();
  const { user, profile, loading, dataLoaded, isFranqueado, isAdmin } = useAuth();
  const { pontosInfo, loading: pontosLoading, fetchPontos } = usePontos();
  const { produtos, loading: prodLoading } = useLojaProdutos();
  const { resgatarProduto } = useLojaResgates();
  const { resolvedTheme } = useTheme();
  const logoImg = resolvedTheme === 'dark' ? logoDark : logoLight;

  // Admin donation state
  const [doarOpen, setDoarOpen] = useState(false);
  const [franqueados, setFranqueados] = useState<{ user_id: string; nome: string }[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [doarPontos, setDoarPontos] = useState('');
  const [doarTitulo, setDoarTitulo] = useState('');
  const [doarLoading, setDoarLoading] = useState(false);

  // Admin preview offset
  const [adminOffset, setAdminOffset] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  // Celebration popup state
  const [celebrationDoacao, setCelebrationDoacao] = useState<Doacao | null>(null);
  const [showRules, setShowRules] = useState(false);

  // Compute adjusted pontos for admin preview
  const CATEGORY_THRESHOLDS = [
    { cat: 'bronze' as FranqueadoCategoria, min: 0, max: 899 },
    { cat: 'silver' as FranqueadoCategoria, min: 900, max: 1620 },
    { cat: 'black' as FranqueadoCategoria, min: 1621, max: 3420 },
    { cat: 'infinity' as FranqueadoCategoria, min: 3421, max: Infinity },
  ];

  const adjustedPontosInfo = useMemo(() => {
    if (adminOffset === 0) return pontosInfo;
    const totalPontosSemestre = Math.max(0, pontosInfo.totalPontosSemestre + adminOffset);
    const saldoDisponivel = Math.max(0, pontosInfo.saldoDisponivel + adminOffset);
    const categoria = getCategory(totalPontosSemestre);
    const currentThreshold = CATEGORY_THRESHOLDS.find(t => t.cat === categoria)!;
    const nextThreshold = CATEGORY_THRESHOLDS.find(t => t.min > currentThreshold.min && categoria !== 'infinity');
    let progressoCategoria = 100;
    let pontosParaProxima = 0;
    let proximaCategoria: FranqueadoCategoria | null = null;
    if (nextThreshold) {
      proximaCategoria = nextThreshold.cat;
      pontosParaProxima = Math.max(0, nextThreshold.min - totalPontosSemestre);
      progressoCategoria = Math.min(100, Math.max(0, ((totalPontosSemestre - currentThreshold.min) / (nextThreshold.min - currentThreshold.min)) * 100));
    }
    return { ...pontosInfo, totalPontosSemestre, saldoDisponivel, categoria, proximaCategoria, pontosParaProxima, progressoCategoria };
  }, [pontosInfo, adminOffset]);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth', { replace: true });
      return;
    }
    if (!loading && dataLoaded && user && !isFranqueado && !isAdmin) navigate('/dashboard', { replace: true });
  }, [loading, dataLoaded, user, isFranqueado, isAdmin, navigate]);

  // Check for unseen donations on load
  useEffect(() => {
    if (!user || loading || !dataLoaded) return;
    const checkDoacoes = async () => {
      const { data } = await supabase
        .from('pontos_doacoes')
        .select('id, titulo, pontos')
        .eq('user_id', user.id)
        .eq('vista', false)
        .order('created_at', { ascending: true })
        .limit(1) as any;
      if (data && data.length > 0) {
        setCelebrationDoacao(data[0]);
        fireCelebrationConfetti();
      }
    };
    checkDoacoes();
  }, [user, loading, dataLoaded]);

  const markDoacaoVista = async () => {
    if (!celebrationDoacao) return;
    await supabase
      .from('pontos_doacoes')
      .update({ vista: true } as any)
      .eq('id', celebrationDoacao.id);
    setCelebrationDoacao(null);
    // Check for more unseen
    if (user) {
      const { data } = await supabase
        .from('pontos_doacoes')
        .select('id, titulo, pontos')
        .eq('user_id', user.id)
        .eq('vista', false)
        .order('created_at', { ascending: true })
        .limit(1) as any;
      if (data && data.length > 0) {
        setCelebrationDoacao(data[0]);
        fireCelebrationConfetti();
      }
    }
  };

  // Load franqueados for admin
  const loadFranqueados = async () => {
    const { data } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'franqueado') as any;
    if (!data) return;
    const userIds = data.map((r: any) => r.user_id);
    if (userIds.length === 0) return;
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, nome')
      .in('user_id', userIds)
      .order('nome');
    setFranqueados((profiles || []) as any);
  };

  const handleDoar = async () => {
    if (!selectedUserId || !doarPontos || !doarTitulo) return;
    const pts = parseInt(doarPontos);
    if (isNaN(pts) || pts <= 0) return;
    setDoarLoading(true);

    const now = new Date();
    const semestre = now.getMonth() < 6 ? 1 : 2;
    const ano = now.getFullYear();

    // Insert into franqueado_pontos_log
    const { data: logEntry, error: logErr } = await supabase
      .from('franqueado_pontos_log')
      .insert({
        user_id: selectedUserId,
        pontos: pts,
        tipo: 'doacao' as any,
        semestre,
        ano,
      })
      .select('id')
      .single() as any;

    if (logErr || !logEntry) {
      toast.error('Erro ao registrar doação');
      setDoarLoading(false);
      return;
    }

    // Insert into pontos_doacoes
    await supabase.from('pontos_doacoes').insert({
      pontos_log_id: logEntry.id,
      user_id: selectedUserId,
      titulo: doarTitulo,
      pontos: pts,
    } as any);

    toast.success(`${pts} pontos doados com sucesso!`);
    setDoarOpen(false);
    setSelectedUserId('');
    setDoarPontos('');
    setDoarTitulo('');
    setDoarLoading(false);
  };

  if (loading || !dataLoaded || pontosLoading) {
    return (
      <div className="min-h-screen bg-background relative flex flex-col">
        <CloudBackground />
        <div className="flex h-64 items-center justify-center relative z-[1]">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  const now = new Date();
  const semestreLabel = now.getMonth() < 6 ? '1º Semestre' : '2º Semestre';

  return (
    <div className="min-h-screen bg-background relative flex flex-col">
      <CloudBackground />
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/50 bg-background/70 px-4 sm:px-6 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60 relative">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain" loading="eager" fetchPriority="high" />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Painel Inicial</span>
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 relative z-[1]">
        {/* Category upgrade celebration */}
        {user && (
          <CategoryUpgradeCelebration
            userId={user.id}
            currentCategory={pontosInfo.categoria}
            totalPontos={pontosInfo.totalPontosSemestre}
            loading={pontosLoading}
          />
        )}

        {/* Donation celebration popup */}
        <AnimatePresence>
          {celebrationDoacao && (
            <Dialog open onOpenChange={() => markDoacaoVista()}>
              <DialogContent className="sm:max-w-md text-center">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  className="flex flex-col items-center gap-4 py-4"
                >
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-yellow-500/10">
                    <Gift className="h-10 w-10 text-yellow-500" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">🎉 Parabéns!</h2>
                  <p className="text-lg text-muted-foreground">
                    Você recebeu <span className="font-bold text-primary">{celebrationDoacao.pontos} pontos</span>
                  </p>
                  <p className="text-sm font-medium text-foreground">{celebrationDoacao.titulo}</p>
                  <Button onClick={markDoacaoVista} className="mt-2">
                    Incrível! 🎊
                  </Button>
                </motion.div>
              </DialogContent>
            </Dialog>
          )}
        </AnimatePresence>

        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Programa de Pontos
              </h1>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1.5" onClick={() => setShowRules(true)}>
                <Info className="h-3.5 w-3.5" />
                Como funciona
              </Button>
            </div>
          </div>

          {/* Admin tools */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={() => setShowPreview(p => !p)}>
                {showPreview ? 'Ocultar Preview' : 'Modo Preview'}
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={() => { setDoarOpen(true); loadFranqueados(); }}>
                <Gift className="h-3.5 w-3.5" />
                Transferir Pontos
              </Button>
              {showPreview && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-primary/30 bg-primary/5 px-3 py-2">
                  {[500, 1000, 3000].map(v => (
                    <Button key={v} size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => setAdminOffset(o => o + v)}>+{v}</Button>
                  ))}
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => setAdminOffset(o => o - 500)}>-500</Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs px-2" onClick={() => setAdminOffset(0)}>Reset</Button>
                  {adminOffset !== 0 && (
                    <span className="text-xs text-muted-foreground">Offset: {adminOffset > 0 ? '+' : ''}{adminOffset} pts</span>
                  )}
                </div>
              )}
            </div>
          )}
          {/* Admin donation dialog */}
          <Dialog open={doarOpen} onOpenChange={setDoarOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Gift className="h-5 w-5 text-primary" />
                  Doar Pontos
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Franqueado</Label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione um franqueado" />
                    </SelectTrigger>
                    <SelectContent>
                      {franqueados.map((f) => (
                        <SelectItem key={f.user_id} value={f.user_id}>{f.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Quantidade de pontos</Label>
                  <Input
                    type="number"
                    min="1"
                    value={doarPontos}
                    onChange={(e) => setDoarPontos(e.target.value)}
                    placeholder="Ex: 100"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Título</Label>
                  <Input
                    value={doarTitulo}
                    onChange={(e) => setDoarTitulo(e.target.value)}
                    placeholder="Ex: Bônus especial, Premiação trimestral"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDoarOpen(false)}>Cancelar</Button>
                <Button
                  onClick={handleDoar}
                  disabled={doarLoading || !selectedUserId || !doarPontos || !doarTitulo}
                >
                  {doarLoading ? 'Doando...' : 'Confirmar Doação'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Premium Card */}
            <div className="flex items-center justify-center">
              <PontosCard pontosInfo={adjustedPontosInfo} userName={profile?.nome || 'Franqueado'} />
            </div>

            {/* Category tiers */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Categorias</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {CATEGORY_INFO.map((tier) => {
                    const isActive = adjustedPontosInfo.categoria === tier.cat;
                    const colors = getCategoryColors(tier.cat);
                    return (
                      <motion.div
                        key={tier.cat}
                        whileHover={{ scale: 1.02 }}
                        className={`card-shimmer-effect relative flex items-center justify-between rounded-xl p-4 transition-all bg-gradient-to-r ${colors.gradient}`}
                      >
                        <div className="relative flex items-center gap-2">
                          <span className={`text-sm font-bold ${colors.accent}`}>
                            {tier.label}
                          </span>
                          {isActive && (
                            <Badge className="text-[10px] px-1.5 py-0 bg-white/20 text-white border-white/30">
                              Atual
                            </Badge>
                          )}
                        </div>
                        <span className={`relative text-sm font-bold tracking-wide ${colors.text}`}>
                          {tier.min}–{tier.max ? tier.max : '∞'} pts
                        </span>
                      </motion.div>
                    );
                  })}

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-muted-foreground gap-1.5"
                    onClick={() => setShowRules(true)}
                  >
                    <Info className="h-3.5 w-3.5" />
                    Consulte as regras
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            {/* Rules dialog */}
            <Dialog open={showRules} onOpenChange={setShowRules}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Regras do Programa</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>💡 <strong className="text-foreground">Categorias:</strong> Sua categoria é definida pelo total de pontos acumulados no semestre (cada matrícula = 30 pontos).</p>
                  <p>🔒 <strong className="text-foreground">Proteção:</strong> No 2º semestre, sua categoria não desce. Ao fim do ano, se não atingir os pontos exigidos, a categoria é reavaliada.</p>
                  <p>🛒 <strong className="text-foreground">Loja:</strong> Pontos gastos na loja <strong>não</strong> afetam sua categoria.</p>
                  <div className="pt-2 space-y-1.5">
                    {CATEGORY_INFO.map((tier) => (
                      <p key={tier.cat}>
                        <strong className="text-foreground">{tier.label}:</strong> {tier.description} ({tier.min}–{tier.max ? tier.max : '∞'} pts)
                      </p>
                    ))}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Store */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="mb-4">
              <h2 className="text-lg font-bold text-foreground">Troque pontos por livros</h2>
            </div>
            <LojaProdutosGrid
              produtos={produtos}
              saldoDisponivel={pontosInfo.saldoDisponivel}
              onResgatar={async (produtoId, pontosCusto) => {
                const result = await resgatarProduto(produtoId, pontosCusto);
                if (!result.error) await fetchPontos();
                return result;
              }}
              loading={prodLoading}
            />
          </motion.div>

          {/* Points history */}
          {pontosInfo.historico.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Histórico de Pontos</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {pontosInfo.historico.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3"
                      >
                      <div className="flex items-center gap-3">
                          {(entry.tipo as string) === 'doacao' ? (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-yellow-500/10 text-yellow-500">
                              <Gift className="h-4 w-4" />
                            </div>
                          ) : entry.tipo === 'matricula' ? (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/10 text-green-500">
                              <ArrowUpRight className="h-4 w-4" />
                            </div>
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10 text-red-500">
                              <ArrowDownRight className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {(entry.tipo as string) === 'doacao' ? 'Doação recebida' : entry.tipo === 'matricula' ? 'Matrícula registrada' : 'Resgate na loja'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(entry.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                          </div>
                        </div>
                        <span className={`font-bold ${entry.tipo === 'resgate' ? 'text-red-500' : (entry.tipo as string) === 'doacao' ? 'text-yellow-500' : 'text-green-500'}`}>
                          {entry.tipo === 'resgate' ? '-' : '+'}{Math.abs(entry.pontos)} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {pontosInfo.historico.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Star className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">
                  Nenhum registro de pontos ainda. As matrículas da sua unidade geram pontos automaticamente!
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
