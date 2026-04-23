import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
} from "recharts";
import {
  Stethoscope, DollarSign, UserCheck, GraduationCap, Settings2, TrendingUp,
  ArrowLeft, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { format, subDays } from "date-fns";

const PILLAR_STEPS = [
  { label: "Analisando Financeiro...", icon: DollarSign },
  { label: "Analisando Retenção...", icon: UserCheck },
  { label: "Analisando Pedagógico...", icon: GraduationCap },
  { label: "Analisando Operacional...", icon: Settings2 },
  { label: "Analisando Comercial...", icon: TrendingUp },
];

function DiagnosticLoading({ progress, step }: { progress: number; step: number }) {
  const StepIcon = PILLAR_STEPS[Math.min(step, 4)]?.icon || Stethoscope;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-xl"
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.5 }}
    >
      <motion.div
        animate={{ scale: [1, 1.15, 1] }}
        transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        className="mb-8"
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 ring-2 ring-primary/20">
          <Stethoscope className="h-12 w-12 text-primary" />
        </div>
      </motion.div>

      <motion.h2
        className="mb-2 text-xl font-semibold text-foreground"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        Diagnosticando sua escola
        <motion.span
          animate={{ opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
        >...</motion.span>
      </motion.h2>

      <div className="w-72 mb-6">
        <Progress value={progress} className="h-2" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <StepIcon className="h-4 w-4" />
          <span>{PILLAR_STEPS[Math.min(step, 4)]?.label}</span>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function getScoreColor(score: number) {
  if (score >= 75) return "text-emerald-500";
  if (score >= 50) return "text-amber-500";
  return "text-red-500";
}

function getScoreIcon(score: number) {
  if (score >= 75) return CheckCircle2;
  if (score >= 50) return AlertCircle;
  return AlertTriangle;
}

function getScoreBg(score: number) {
  if (score >= 75) return "bg-emerald-500/10";
  if (score >= 50) return "bg-amber-500/10";
  return "bg-red-500/10";
}

const TIPS: Record<string, string> = {
  "Financeiro": "Revise as receitas vencidas e entre em contato com inadimplentes. Considere oferecer condições especiais para regularização.",
  "Retenção": "Acompanhe de perto os alunos que demonstram sinais de desistência. Agende conversas individuais com responsáveis.",
  "Pedagógico": "Identifique alunos com frequência abaixo de 60% e implemente um plano de recuperação com o professor.",
  "Operacional": "Equilibre a ocupação das turmas e garanta que todas tenham professor designado.",
  "Comercial": "Aumente o volume de matrículas e acompanhe o crescimento mês a mês para garantir a saúde comercial.",
};

export default function DiagnosticoFive() {
  const { user, profile, isFranqueado, isAdmin, escolaIds, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [showLoading, setShowLoading] = useState(true);
  const [loadingStep, setLoadingStep] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);

  // Support multi-school franqueados
  const escolaId = escolaIds.length === 1 ? escolaIds[0] : profile?.escola_id;
  const multiEscola = escolaIds.length > 1;

  // Fetch all data in parallel
  const { data: receitas } = useQuery({
    queryKey: ["diag-receitas", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("receitas").select("*");
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });

  const { data: despesas } = useQuery({
    queryKey: ["diag-despesas", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("despesas").select("*");
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });

  const { data: alunos } = useQuery({
    queryKey: ["diag-alunos", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("alunos").select("*");
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });

  const { data: turmas } = useQuery({
    queryKey: ["diag-turmas", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("turmas").select("*").eq("status", "aberta");
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });

  const { data: turmaAlunos } = useQuery({
    queryKey: ["diag-turma-alunos", escolaId, escolaIds],
    queryFn: async () => {
      if ((!escolaId && !multiEscola) || !turmas) return [];
      const ids = turmas.map(t => t.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("turma_alunos").select("*").in("turma_id", ids);
      return data || [];
    },
    enabled: (!!escolaId || multiEscola) && !!turmas,
  });

  const { data: presencas } = useQuery({
    queryKey: ["diag-presencas", escolaId, escolaIds],
    queryFn: async () => {
      if ((!escolaId && !multiEscola) || !turmas) return [];
      const ids = turmas.map(t => t.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("presencas").select("*").in("turma_id", ids);
      return data || [];
    },
    enabled: (!!escolaId || multiEscola) && !!turmas,
  });

  const { data: npsAlunos } = useQuery({
    queryKey: ["diag-nps", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("nps_alunos").select("*").not("respondido_at", "is", null);
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });

  const { data: matriculas } = useQuery({
    queryKey: ["diag-matriculas", escolaId, escolaIds],
    queryFn: async () => {
      if (!escolaId && !multiEscola) return [];
      let query = supabase.from("matriculas").select("*");
      if (multiEscola) query = query.in("escola_id", escolaIds);
      else query = query.eq("escola_id", escolaId!);
      const { data } = await query;
      return data || [];
    },
    enabled: !!escolaId || multiEscola,
  });


  const { data: feedbacks } = useQuery({
    queryKey: ["diag-feedbacks", escolaId, escolaIds],
    queryFn: async () => {
      if ((!escolaId && !multiEscola) || !turmas) return [];
      const ids = turmas.map(t => t.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("turma_aula_feedback").select("*").in("turma_id", ids);
      return data || [];
    },
    enabled: (!!escolaId || multiEscola) && !!turmas,
  });

  // Loading animation
  useEffect(() => {
    if (!showLoading) return;
    const interval = setInterval(() => {
      setLoadingStep(s => {
        const next = s + 1;
        if (next >= 5) {
          clearInterval(interval);
          setTimeout(() => setShowLoading(false), 600);
        }
        return Math.min(next, 4);
      });
      setLoadingProgress(p => Math.min(p + 20, 100));
    }, 500);
    return () => clearInterval(interval);
  }, [showLoading]);

  // Calculate scores
  const scores = useMemo(() => {
    // FINANCEIRO
    let financeiro = 50;
    if (receitas && receitas.length > 0) {
      const total = receitas.length;
      const vencidas = receitas.filter(r => !r.pago && new Date(r.data_vencimento) < new Date()).length;
      const inadimplencia = total > 0 ? (vencidas / total) : 0;
      // Score: 100 if 0% default, 0 if 50%+ default
      financeiro = Math.max(0, Math.min(100, Math.round((1 - inadimplencia * 2) * 100)));
    }
    const receitaTotal = (receitas || []).filter(r => r.pago).reduce((s, r) => s + Number(r.valor), 0);
    const despesaTotal = (despesas || []).filter(d => d.pago).reduce((s, d) => s + Number(d.valor), 0);
    const lucroReal = receitaTotal - despesaTotal;

    // RETENÇÃO
    let retencao = 50;
    if (alunos && alunos.length > 0) {
      const ativos = alunos.filter(a => a.status === "ativo").length;
      const cancelados = alunos.filter(a => a.status === "cancelado").length;
      const total = alunos.length;
      const churnRate = total > 0 ? cancelados / total : 0;
      retencao = Math.max(0, Math.min(100, Math.round((1 - churnRate * 3) * 100)));
      const thirtyDaysAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");
      const novos = alunos.filter(a => a.data_ingresso >= thirtyDaysAgo).length;
      // Boost for growth
      if (novos > 0) retencao = Math.min(100, retencao + Math.min(novos * 2, 15));
    }
    const alunosAtivos = (alunos || []).filter(a => a.status === "ativo").length;
    const cancelados30d = (alunos || []).filter(a => a.status === "cancelado" && a.data_cancelamento && a.data_cancelamento >= format(subDays(new Date(), 30), "yyyy-MM-dd")).length;
    const novos30d = (alunos || []).filter(a => a.data_ingresso >= format(subDays(new Date(), 30), "yyyy-MM-dd")).length;

    // PEDAGÓGICO
    let pedagogico = 50;
    if (presencas && presencas.length > 0) {
      const presentes = presencas.filter(p => p.presente).length;
      const freqMedia = presentes / presencas.length;
      pedagogico = Math.round(freqMedia * 100);
    }
    const freqMedia = presencas && presencas.length > 0
      ? Math.round((presencas.filter(p => p.presente).length / presencas.length) * 100)
      : 0;

    // Alunos em risco (freq < 60%)
    const alunoFreqs: Record<string, { total: number; presentes: number }> = {};
    (presencas || []).forEach(p => {
      if (!alunoFreqs[p.aluno_id]) alunoFreqs[p.aluno_id] = { total: 0, presentes: 0 };
      alunoFreqs[p.aluno_id].total++;
      if (p.presente) alunoFreqs[p.aluno_id].presentes++;
    });
    const alunosEmRisco = Object.values(alunoFreqs).filter(f => f.total > 0 && (f.presentes / f.total) < 0.6).length;

    // NPS
    const npsMedia = npsAlunos && npsAlunos.length > 0
      ? Math.round(npsAlunos.reduce((s, n) => s + (Number(n.nota_professor || 0) + Number(n.nota_estrutura || 0) + Number(n.nota_metodologia || 0)) / 3, 0) / npsAlunos.length * 10)
      : 0;

    // OPERACIONAL
    let operacional = 50;
    if (turmas && turmas.length > 0 && turmaAlunos) {
      const ocupacoes = turmas.map(t => {
        const count = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
        return t.max_alunos ? count / t.max_alunos : 0;
      });
      const avgOcupacao = ocupacoes.reduce((s, v) => s + v, 0) / ocupacoes.length;
      const semProfessor = turmas.filter(t => !t.professor_id).length;
      const penalidade = (semProfessor / turmas.length) * 30;
      operacional = Math.max(0, Math.min(100, Math.round(avgOcupacao * 100 - penalidade)));
    }
    const ocupacaoMedia = turmas && turmas.length > 0 && turmaAlunos
      ? Math.round(turmas.reduce((s, t) => {
          const count = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
          return s + (t.max_alunos ? (count / t.max_alunos) * 100 : 0);
        }, 0) / turmas.length)
      : 0;
    const semProfessor = (turmas || []).filter(t => !t.professor_id).length;

    // COMERCIAL
    let comercial = 50;
    const thirtyDaysAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");
    const sixtyDaysAgo = format(subDays(new Date(), 60), "yyyy-MM-dd");
    const totalMatriculas = (matriculas || []).length;
    const matriculas30d = (matriculas || []).filter(m => m.data_matricula >= thirtyDaysAgo).length;
    const matriculas30_60d = (matriculas || []).filter(m => m.data_matricula >= sixtyDaysAgo && m.data_matricula < thirtyDaysAgo).length;
    const crescimentoMatriculas = matriculas30_60d > 0 ? Math.round(((matriculas30d - matriculas30_60d) / matriculas30_60d) * 100) : matriculas30d > 0 ? 100 : 0;
    // Faturamento via matrículas (preco_final)
    const faturamento30d = (matriculas || [])
      .filter(m => m.data_matricula >= thirtyDaysAgo)
      .reduce((s, m) => s + Number(m.preco_final || 0), 0);
    const ticketMedio = matriculas30d > 0 ? faturamento30d / matriculas30d : 0;

    comercial = Math.min(100, matriculas30d * 5);

    const geral = Math.round((financeiro + retencao + pedagogico + operacional + comercial) / 5);

    return {
      geral,
      pilares: [
        {
          nome: "Financeiro", score: financeiro, icon: DollarSign,
          metricas: [
            { label: "Receita recebida", value: `R$ ${receitaTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
            { label: "Despesas pagas", value: `R$ ${despesaTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
            { label: "Lucro real", value: `R$ ${lucroReal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
            { label: "Inadimplência", value: `${receitas ? Math.round((receitas.filter(r => !r.pago && new Date(r.data_vencimento) < new Date()).length / Math.max(receitas.length, 1)) * 100) : 0}%` },
          ],
        },
        {
          nome: "Retenção", score: retencao, icon: UserCheck,
          metricas: [
            { label: "Alunos ativos", value: alunosAtivos.toString() },
            { label: "Novos (30d)", value: novos30d.toString() },
            { label: "Cancelados (30d)", value: cancelados30d.toString() },
            { label: "Saldo líquido", value: `${novos30d - cancelados30d >= 0 ? "+" : ""}${novos30d - cancelados30d}` },
          ],
        },
        {
          nome: "Pedagógico", score: pedagogico, icon: GraduationCap,
          metricas: [
            { label: "Frequência média", value: `${freqMedia}%` },
            { label: "NPS médio", value: npsMedia ? `${npsMedia}/100` : "Sem dados" },
            { label: "Alunos em risco", value: alunosEmRisco.toString() },
            { label: "Total presenças", value: (presencas || []).length.toString() },
          ],
        },
        {
          nome: "Operacional", score: operacional, icon: Settings2,
          metricas: [
            { label: "Turmas abertas", value: (turmas || []).length.toString() },
            { label: "Ocupação média", value: `${ocupacaoMedia}%` },
            { label: "Sem professor", value: semProfessor.toString() },
            { label: "Feedbacks", value: (feedbacks || []).length.toString() },
          ],
        },
        {
          nome: "Comercial", score: comercial, icon: TrendingUp,
          metricas: [
            { label: "Total matrículas", value: totalMatriculas.toString() },
            { label: "Matrículas (30d)", value: matriculas30d.toString() },
            { label: "Crescimento", value: `${crescimentoMatriculas >= 0 ? "+" : ""}${crescimentoMatriculas}%` },
            { label: "Faturamento (30d)", value: `R$ ${faturamento30d.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
            { label: "Ticket médio", value: `R$ ${ticketMedio.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
          ],
        },
      ],
    };
  }, [receitas, despesas, alunos, turmas, turmaAlunos, presencas, npsAlunos, matriculas, feedbacks]);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { replace: true });
    if (!authLoading && user && !isFranqueado && !isAdmin) navigate("/", { replace: true });
  }, [authLoading, user, isFranqueado, isAdmin, navigate]);

  if (authLoading) return null;

  const radarData = scores.pilares.map(p => ({
    subject: p.nome,
    score: p.score,
    fullMark: 100,
  }));

  return (
    <div className="min-h-screen bg-background">
      <AnimatePresence>
        {showLoading && <DiagnosticLoading progress={loadingProgress} step={loadingStep} />}
      </AnimatePresence>

      {!showLoading && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Header */}
          <header className="sticky top-0 z-10 border-b border-border/50 bg-background/80 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-4">
              <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Stethoscope className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-foreground">Diagnóstico Five</h1>
                  <p className="text-xs text-muted-foreground">Saúde geral da sua unidade</p>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <div className={`text-3xl font-black ${getScoreColor(scores.geral)}`}>
                  {scores.geral}
                </div>
                <span className="text-sm text-muted-foreground">/100</span>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
            {/* Radar Chart */}
            <Card className="border-border/50">
              <CardContent className="pt-6">
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                      />
                      <Radar
                        name="Score"
                        dataKey="score"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Pillar Cards */}
            <div className="space-y-4">
              {scores.pilares.map((pilar, i) => {
                const Icon = pilar.icon;
                const ScoreIcon = getScoreIcon(pilar.score);
                const isExpanded = expandedPillar === pilar.nome;

                return (
                  <motion.div
                    key={pilar.nome}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <Card
                      className={`border-border/50 cursor-pointer transition-all hover:shadow-md ${isExpanded ? "ring-1 ring-primary/30" : ""}`}
                      onClick={() => setExpandedPillar(isExpanded ? null : pilar.nome)}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${getScoreBg(pilar.score)}`}>
                              <Icon className={`h-5 w-5 ${getScoreColor(pilar.score)}`} />
                            </div>
                            <div>
                              <CardTitle className="text-base">{pilar.nome}</CardTitle>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <ScoreIcon className={`h-3.5 w-3.5 ${getScoreColor(pilar.score)}`} />
                                <span className={`text-sm font-bold ${getScoreColor(pilar.score)}`}>
                                  {pilar.score}/100
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Progress value={pilar.score} className="w-24 h-2" />
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                      </CardHeader>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <CardContent className="pt-2 pb-4">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                                {pilar.metricas.map(m => (
                                  <div key={m.label} className="rounded-lg bg-muted/50 p-3">
                                    <p className="text-xs text-muted-foreground">{m.label}</p>
                                    <p className="text-sm font-semibold text-foreground mt-0.5">{m.value}</p>
                                  </div>
                                ))}
                              </div>
                              {pilar.score < 60 && (
                                <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3">
                                  <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                                  <p className="text-xs text-destructive">
                                    {TIPS[pilar.nome]}
                                  </p>
                                </div>
                              )}
                            </CardContent>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </main>
        </motion.div>
      )}
    </div>
  );
}
