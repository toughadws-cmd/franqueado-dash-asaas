import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useEscolas } from "@/hooks/useEscolas";
import { isTestSchool } from "@/lib/testSchoolUtils";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
} from "recharts";
import {
  Trophy, TrendingUp, DollarSign, GraduationCap, ShieldCheck, Zap,
  ArrowLeft, ChevronDown, ChevronUp, Crown, Medal,
} from "lucide-react";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const PILLAR_META = [
  { key: "comercial", label: "Comercial", peso: 0.25, icon: TrendingUp, color: "hsl(var(--primary))" },
  { key: "financeiro", label: "Financeiro", peso: 0.20, icon: DollarSign, color: "#10b981" },
  { key: "pedagogico", label: "Pedagógico", peso: 0.20, icon: GraduationCap, color: "#8b5cf6" },
  { key: "retencao", label: "Retenção", peso: 0.20, icon: ShieldCheck, color: "#f59e0b" },
  { key: "engajamento", label: "Engajamento", peso: 0.15, icon: Zap, color: "#ec4899" },
];

function scoreColor(score: number) {
  if (score >= 70) return "text-emerald-500";
  if (score >= 40) return "text-amber-500";
  return "text-red-500";
}

function scoreBg(score: number) {
  if (score >= 70) return "bg-emerald-500/10";
  if (score >= 40) return "bg-amber-500/10";
  return "bg-red-500/10";
}

function minMax(values: number[]): { min: number; max: number } {
  if (!values.length) return { min: 0, max: 1 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max: max === min ? max + 1 : max };
}

function normalize(value: number, min: number, max: number): number {
  return Math.round(((value - min) / (max - min)) * 100);
}

export default function RankingFranqueados() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, dataLoaded } = useAuth();
  const { escolas } = useEscolas();
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());
  const [regiaoFilter, setRegiaoFilter] = useState("all");
  const [expandedEscola, setExpandedEscola] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate("/auth", { replace: true });
    if (!loading && dataLoaded && user && !isAdmin) navigate("/dashboard", { replace: true });
  }, [loading, dataLoaded, user, isAdmin, navigate]);

  const activeSchools = useMemo(() => {
    return escolas.filter(e => e.ativa && !isTestSchool(e.nome));
  }, [escolas]);

  const regioes = useMemo(() => {
    const set = new Set(activeSchools.map(e => e.regiao).filter(Boolean));
    return Array.from(set).sort() as string[];
  }, [activeSchools]);

  const filteredSchools = useMemo(() => {
    if (regiaoFilter === "all") return activeSchools;
    return activeSchools.filter(e => e.regiao === regiaoFilter);
  }, [activeSchools, regiaoFilter]);

  const schoolIds = useMemo(() => filteredSchools.map(e => e.id), [filteredSchools]);

  // Data queries
  const { data: matriculasData } = useQuery({
    queryKey: ["rf-matriculas", ano],
    queryFn: async () => {
      const { data } = await supabase.from("matriculas").select("id, escola_id, data_matricula").gte("data_matricula", `${ano}-01-01`).lte("data_matricula", `${ano}-12-31`);
      return data || [];
    },
  });

  const { data: agendamentosData } = useQuery({
    queryKey: ["rf-agendamentos", ano],
    queryFn: async () => {
      const { data } = await supabase.from("agendamentos").select("id, escola_id, data_agendamento, status").gte("data_agendamento", `${ano}-01-01`).lte("data_agendamento", `${ano}-12-31`);
      return data || [];
    },
  });

  const { data: receitasData } = useQuery({
    queryKey: ["rf-receitas", mes, ano],
    queryFn: async () => {
      const { data } = await supabase.from("receitas").select("id, escola_id, valor, pago, data_vencimento, mes_referencia, ano_referencia").eq("mes_referencia", mes).eq("ano_referencia", ano);
      return data || [];
    },
  });

  const { data: despesasData } = useQuery({
    queryKey: ["rf-despesas", mes, ano],
    queryFn: async () => {
      const { data } = await supabase.from("despesas").select("id, escola_id, valor, pago, mes_referencia, ano_referencia").eq("mes_referencia", mes).eq("ano_referencia", ano);
      return data || [];
    },
  });

  const { data: presencasData } = useQuery({
    queryKey: ["rf-presencas", mes, ano],
    queryFn: async () => {
      const startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
      const endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
      const { data } = await supabase.from("presencas").select("id, turma_id, presente, tipo").gte("data_aula", startDate).lte("data_aula", endDate);
      return data || [];
    },
  });

  const { data: turmasData } = useQuery({
    queryKey: ["rf-turmas"],
    queryFn: async () => {
      const { data } = await supabase.from("turmas").select("id, escola_id, professor_id, status");
      return data || [];
    },
  });

  const { data: provasData } = useQuery({
    queryKey: ["rf-provas", mes, ano],
    queryFn: async () => {
      const startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
      const endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
      const { data } = await supabase.from("provas_pendentes").select("id, turma_id, nota, corrigido").eq("corrigido", true).gte("corrigido_at", startDate).lte("corrigido_at", endDate);
      return data || [];
    },
  });

  const { data: feedbackAulaData } = useQuery({
    queryKey: ["rf-feedback-aula", mes, ano],
    queryFn: async () => {
      const startDate = `${ano}-${String(mes).padStart(2, '0')}-01T00:00:00`;
      const endDate = `${ano}-${String(mes).padStart(2, '0')}-31T23:59:59`;
      const { data } = await supabase.from("turma_aula_feedback").select("id, turma_id").gte("created_at", startDate).lte("created_at", endDate);
      return data || [];
    },
  });

  const { data: alunosData } = useQuery({
    queryKey: ["rf-alunos"],
    queryFn: async () => {
      const { data } = await supabase.from("alunos").select("id, escola_id, status, data_cancelamento, data_renovacao");
      return data || [];
    },
  });

  const { data: contratosData } = useQuery({
    queryKey: ["rf-contratos"],
    queryFn: async () => {
      const { data } = await supabase.from("contratos").select("id, escola_id, status, data_fim");
      return data || [];
    },
  });

  const { data: feedbackAdmData } = useQuery({
    queryKey: ["rf-feedback-adm"],
    queryFn: async () => {
      const { data } = await supabase.from("feedback_administrativo").select("id, escola_id, status");
      return data || [];
    },
  });

  const { data: auditData } = useQuery({
    queryKey: ["rf-audit", mes, ano],
    queryFn: async () => {
      const startDate = `${ano}-${String(mes).padStart(2, '0')}-01T00:00:00`;
      const endDate = `${ano}-${String(mes).padStart(2, '0')}-31T23:59:59`;
      const { data } = await supabase.from("audit_logs").select("id, user_id, created_at").gte("created_at", startDate).lte("created_at", endDate);
      return data || [];
    },
  });

  const { data: npsAlunosData } = useQuery({
    queryKey: ["rf-nps-alunos"],
    queryFn: async () => {
      const { data } = await supabase.from("nps_alunos").select("id, escola_id, recomendaria, respondido_at").not("respondido_at", "is", null);
      return data || [];
    },
  });

  const { data: reunioesData } = useQuery({
    queryKey: ["rf-reunioes"],
    queryFn: async () => {
      const { data } = await supabase.from("reunioes_franqueados").select("id, escola_id, nps_nota, nps_respondido_at").not("nps_respondido_at", "is", null);
      return data || [];
    },
  });

  const { data: usuarioEscolasData } = useQuery({
    queryKey: ["rf-usuario-escolas"],
    queryFn: async () => {
      const { data } = await supabase.from("usuario_escolas").select("user_id, escola_id");
      return data || [];
    },
  });

  // Build turma → escola map
  const turmaEscolaMap = useMemo(() => {
    const m = new Map<string, string>();
    turmasData?.forEach(t => m.set(t.id, t.escola_id));
    return m;
  }, [turmasData]);

  // User → escola map
  const userEscolaMap = useMemo(() => {
    const m = new Map<string, string>();
    usuarioEscolasData?.forEach(ue => m.set(ue.user_id, ue.escola_id));
    return m;
  }, [usuarioEscolasData]);

  // Calculate scores
  const rankings = useMemo(() => {
    if (!filteredSchools.length) return [];

    const rawScores: Record<string, {
      comercial: number; financeiro: number; pedagogico: number; retencao: number; engajamento: number;
      details: Record<string, Record<string, number>>;
    }> = {};

    filteredSchools.forEach(escola => {
      const eid = escola.id;

      // === COMERCIAL ===
      const mesMatriculas = (matriculasData || []).filter(m => {
        const d = new Date(m.data_matricula);
        return m.escola_id === eid && d.getMonth() + 1 === mes && d.getFullYear() === ano;
      }).length;

      const prevMesMatriculas = (matriculasData || []).filter(m => {
        const d = new Date(m.data_matricula);
        const pm = mes === 1 ? 12 : mes - 1;
        const pa = mes === 1 ? ano - 1 : ano;
        return m.escola_id === eid && d.getMonth() + 1 === pm && d.getFullYear() === pa;
      }).length;

      const escolaAgendamentos = (agendamentosData || []).filter(a => {
        const d = new Date(a.data_agendamento);
        return a.escola_id === eid && d.getMonth() + 1 === mes && d.getFullYear() === ano;
      });
      const totalAgend = escolaAgendamentos.length;
      const convertidos = escolaAgendamentos.filter(a => (a.status as string) === 'compareceu').length;
      const conversao = totalAgend > 0 ? convertidos / totalAgend : 0;
      const crescimento = prevMesMatriculas > 0 ? (mesMatriculas - prevMesMatriculas) / prevMesMatriculas : (mesMatriculas > 0 ? 1 : 0);

      const comercialRaw = mesMatriculas * 0.4 + conversao * 100 * 0.4 + Math.min(crescimento * 100, 100) * 0.2;

      // === FINANCEIRO ===
      const escolaReceitas = (receitasData || []).filter(r => r.escola_id === eid);
      const totalReceitas = escolaReceitas.reduce((s, r) => s + Number(r.valor), 0);
      const receitasPagas = escolaReceitas.filter(r => r.pago).reduce((s, r) => s + Number(r.valor), 0);
      const inadimplencia = totalReceitas > 0 ? 1 - (receitasPagas / totalReceitas) : 0;

      const escolaAlunos = (alunosData || []).filter(a => a.escola_id === eid && a.status === 'ativo');
      const ticketMedio = escolaAlunos.length > 0 ? totalReceitas / escolaAlunos.length : 0;

      const escolaDespesas = (despesasData || []).filter(d => d.escola_id === eid);
      const totalDespesas = escolaDespesas.reduce((s, d) => s + Number(d.valor), 0);
      const margem = totalReceitas > 0 ? (totalReceitas - totalDespesas) / totalReceitas : 0;

      const financeiroRaw = (1 - inadimplencia) * 100 * 0.5 + ticketMedio * 0.25 + Math.max(margem * 100, 0) * 0.25;

      // === PEDAGÓGICO ===
      const escolaTurmaIds = (turmasData || []).filter(t => t.escola_id === eid).map(t => t.id);
      const escolaPresencas = (presencasData || []).filter(p => escolaTurmaIds.includes(p.turma_id));
      const totalPresencas = escolaPresencas.length;
      const presentes = escolaPresencas.filter(p => p.tipo === 'presente').length;
      const freqMedia = totalPresencas > 0 ? presentes / totalPresencas : 0;

      const escolaProvas = (provasData || []).filter(p => escolaTurmaIds.includes(p.turma_id));
      const mediaNotas = escolaProvas.length > 0 ? escolaProvas.reduce((s, p) => s + Number(p.nota || 0), 0) / escolaProvas.length : 0;

      const escolaFeedback = (feedbackAulaData || []).filter(f => escolaTurmaIds.includes(f.turma_id));
      const aulasTurmas = (turmasData || []).filter(t => t.escola_id === eid && t.status === 'aberta');
      const totalAulasEsperadas = aulasTurmas.length * 4; // ~4 aulas/mês
      const coberturaFeedback = totalAulasEsperadas > 0 ? Math.min(escolaFeedback.length / totalAulasEsperadas, 1) : 0;

      const pedagogicoRaw = freqMedia * 100 * 0.4 + (mediaNotas / 10) * 100 * 0.3 + coberturaFeedback * 100 * 0.3;

      // === RETENÇÃO ===
      const totalAlunosEscola = (alunosData || []).filter(a => a.escola_id === eid);
      const cancelados = totalAlunosEscola.filter(a => a.status === 'cancelado').length;
      const churnRate = totalAlunosEscola.length > 0 ? cancelados / totalAlunosEscola.length : 0;
      const renovados = totalAlunosEscola.filter(a => a.data_renovacao).length;
      const rematriculaRate = totalAlunosEscola.length > 0 ? renovados / totalAlunosEscola.length : 0;

      const escolaFeedbackAdm = (feedbackAdmData || []).filter(f => f.escola_id === eid);
      const totalFeedbackAdm = escolaFeedbackAdm.length;
      const resolvidosFeedback = escolaFeedbackAdm.filter(f => f.status === 'resolvido').length;
      const feedbackResolvidoRate = totalFeedbackAdm > 0 ? resolvidosFeedback / totalFeedbackAdm : 1;

      const retencaoRaw = (1 - churnRate) * 100 * 0.5 + rematriculaRate * 100 * 0.3 + feedbackResolvidoRate * 100 * 0.2;

      // === ENGAJAMENTO ===
      const escolaUserIds = (usuarioEscolasData || []).filter(ue => ue.escola_id === eid).map(ue => ue.user_id);
      const auditCount = (auditData || []).filter(a => a.user_id && escolaUserIds.includes(a.user_id)).length;

      const escolaNps = (npsAlunosData || []).filter(n => n.escola_id === eid);
      const npsPositivos = escolaNps.filter(n => n.recomendaria === true).length;
      const npsNegativos = escolaNps.filter(n => n.recomendaria === false).length;
      const npsScore = escolaNps.length > 0 ? ((npsPositivos - npsNegativos) / escolaNps.length) * 100 : 50;

      const escolaReunioes = (reunioesData || []).filter(r => r.escola_id === eid && r.nps_nota != null);
      const mediaReuniao = escolaReunioes.length > 0 ? escolaReunioes.reduce((s, r) => s + (r.nps_nota || 0), 0) / escolaReunioes.length : 5;

      const engajamentoRaw = auditCount * 0.4 + Math.max(npsScore, 0) * 0.4 + (mediaReuniao / 10) * 100 * 0.2;

      rawScores[eid] = {
        comercial: comercialRaw,
        financeiro: financeiroRaw,
        pedagogico: pedagogicoRaw,
        retencao: retencaoRaw,
        engajamento: engajamentoRaw,
        details: {
          comercial: { "Matrículas": mesMatriculas, "Conversão": Math.round(conversao * 100), "Crescimento": Math.round(crescimento * 100) },
          financeiro: { "Inadimplência": Math.round(inadimplencia * 100), "Ticket Médio": Math.round(ticketMedio), "Margem": Math.round(margem * 100) },
          pedagogico: { "Frequência": Math.round(freqMedia * 100), "Média Notas": Number(mediaNotas.toFixed(1)), "Cobertura Feedback": Math.round(coberturaFeedback * 100) },
          retencao: { "Churn": Math.round(churnRate * 100), "Renovação": Math.round(rematriculaRate * 100), "Feedbacks Resolvidos": Math.round(feedbackResolvidoRate * 100) },
          engajamento: { "Ações no Sistema": auditCount, "NPS Alunos": Math.round(npsScore), "NPS Reunião": Number(mediaReuniao.toFixed(1)) },
        },
      };
    });

    // Normalize using min-max
    const pillars = ["comercial", "financeiro", "pedagogico", "retencao", "engajamento"] as const;
    const normalizedScores: Record<string, Record<string, number>> = {};

    pillars.forEach(pillar => {
      const vals = Object.values(rawScores).map(s => s[pillar]);
      const { min, max } = minMax(vals);
      Object.keys(rawScores).forEach(eid => {
        if (!normalizedScores[eid]) normalizedScores[eid] = {};
        normalizedScores[eid][pillar] = normalize(rawScores[eid][pillar], min, max);
      });
    });

    // Final score
    return filteredSchools.map(escola => {
      const scores = normalizedScores[escola.id] || { comercial: 0, financeiro: 0, pedagogico: 0, retencao: 0, engajamento: 0 };
      const final = Math.round(
        scores.comercial * 0.25 + scores.financeiro * 0.20 + scores.pedagogico * 0.20 + scores.retencao * 0.20 + scores.engajamento * 0.15
      );
      return {
        id: escola.id,
        nome: escola.nome,
        regiao: escola.regiao || "—",
        scores,
        final,
        details: rawScores[escola.id]?.details || {},
      };
    }).sort((a, b) => b.final - a.final);
  }, [filteredSchools, matriculasData, agendamentosData, receitasData, despesasData, presencasData, turmasData, provasData, feedbackAulaData, alunosData, contratosData, feedbackAdmData, auditData, npsAlunosData, reunioesData, usuarioEscolasData, mes, ano]);

  const anos = [now.getFullYear(), now.getFullYear() - 1];

  if (loading || !dataLoaded) {
    return (
      <DashboardLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  const top3 = rankings.slice(0, 3);
  const podiumIcons = [Crown, Medal, Medal];
  const podiumColors = ["text-amber-400", "text-slate-400", "text-orange-600"];
  const podiumBorders = ["ring-amber-400/30", "ring-slate-400/30", "ring-orange-600/30"];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/franchising")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl flex items-center gap-2">
                <Trophy className="h-7 w-7 text-primary" />
                Ranking de Franqueados
              </h1>
              <p className="text-sm text-muted-foreground">Avaliação 360° — 5 pilares de desempenho</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
            <SelectTrigger className="h-9 w-full sm:w-[160px]">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {MESES.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
            <SelectTrigger className="h-9 w-full sm:w-[120px]">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {anos.map(a => (
                <SelectItem key={a} value={String(a)}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {regioes.length > 0 && (
            <Select value={regiaoFilter} onValueChange={setRegiaoFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[180px]">
                <SelectValue placeholder="Região" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as regiões</SelectItem>
                {regioes.map(r => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Podium */}
        {top3.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-3">
            {top3.map((escola, i) => {
              const Icon = podiumIcons[i];
              return (
                <motion.div
                  key={escola.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: i * 0.15 }}
                >
                  <Card className={`relative overflow-hidden ring-2 ${podiumBorders[i]}`}>
                    <CardContent className="p-5 text-center">
                      <div className="mb-3 flex justify-center">
                        <div className={`flex h-14 w-14 items-center justify-center rounded-full ${scoreBg(escola.final)} ring-2 ${podiumBorders[i]}`}>
                          <Icon className={`h-7 w-7 ${podiumColors[i]}`} />
                        </div>
                      </div>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        {i === 0 ? "1º Lugar" : i === 1 ? "2º Lugar" : "3º Lugar"}
                      </p>
                      <p className="mt-1 truncate text-lg font-bold text-foreground">{escola.nome}</p>
                      <p className={`mt-1 text-3xl font-black ${scoreColor(escola.final)}`}>{escola.final}</p>
                      <p className="text-xs text-muted-foreground">pontos</p>
                      <div className="mt-3 flex justify-center gap-1.5 flex-wrap">
                        {PILLAR_META.map(p => (
                          <Badge key={p.key} variant="secondary" className="text-[10px] gap-0.5 px-1.5">
                            {p.label.slice(0, 3)}: {escola.scores[p.key]}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Pillar Legend */}
        <div className="flex flex-wrap gap-2">
          {PILLAR_META.map(p => {
            const Icon = p.icon;
            return (
              <Badge key={p.key} variant="outline" className="gap-1 text-xs">
                <Icon className="h-3 w-3" />
                {p.label} ({Math.round(p.peso * 100)}%)
              </Badge>
            );
          })}
        </div>

        {/* Full Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Ranking Completo</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Escola</TableHead>
                    <TableHead className="text-center">Score</TableHead>
                    {PILLAR_META.map(p => (
                      <TableHead key={p.key} className="text-center hidden sm:table-cell">{p.label}</TableHead>
                    ))}
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankings.map((escola, i) => (
                    <>
                      <TableRow
                        key={escola.id}
                        className="cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => setExpandedEscola(expandedEscola === escola.id ? null : escola.id)}
                      >
                        <TableCell className="text-center font-bold text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="font-medium">{escola.nome}</TableCell>
                        <TableCell className="text-center">
                          <span className={`text-lg font-black ${scoreColor(escola.final)}`}>{escola.final}</span>
                        </TableCell>
                        {PILLAR_META.map(p => (
                          <TableCell key={p.key} className="text-center hidden sm:table-cell">
                            <span className={`font-semibold ${scoreColor(escola.scores[p.key])}`}>
                              {escola.scores[p.key]}
                            </span>
                          </TableCell>
                        ))}
                        <TableCell>
                          {expandedEscola === escola.id ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                      </TableRow>
                      <AnimatePresence>
                        {expandedEscola === escola.id && (
                          <TableRow key={`${escola.id}-detail`}>
                            <TableCell colSpan={8} className="p-0">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="overflow-hidden"
                              >
                                <div className="grid gap-4 p-4 sm:grid-cols-2">
                                  {/* Radar Chart */}
                                  <div className="flex items-center justify-center">
                                    <div className="h-[260px] w-full max-w-[320px]">
                                      <ResponsiveContainer width="100%" height="100%">
                                        <RadarChart data={PILLAR_META.map(p => ({
                                          pilar: p.label,
                                          score: escola.scores[p.key],
                                        }))}>
                                          <PolarGrid stroke="hsl(var(--border))" />
                                          <PolarAngleAxis
                                            dataKey="pilar"
                                            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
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
                                  </div>
                                  {/* Sub-metrics */}
                                  <div className="space-y-3">
                                    {PILLAR_META.map(p => {
                                      const Icon = p.icon;
                                      const details = escola.details[p.key] || {};
                                      return (
                                        <div key={p.key} className="rounded-lg border border-border p-3">
                                          <div className="mb-2 flex items-center gap-2">
                                            <Icon className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-semibold">{p.label}</span>
                                            <span className={`ml-auto text-sm font-bold ${scoreColor(escola.scores[p.key])}`}>
                                              {escola.scores[p.key]}
                                            </span>
                                          </div>
                                          <div className="flex flex-wrap gap-2">
                                            {Object.entries(details).map(([label, val]) => (
                                              <Badge key={label} variant="secondary" className="text-[10px]">
                                                {label}: {typeof val === 'number' && label.includes('%') ? `${val}%` : val}
                                              </Badge>
                                            ))}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </motion.div>
                            </TableCell>
                          </TableRow>
                        )}
                      </AnimatePresence>
                    </>
                  ))}
                  {rankings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        Nenhuma escola encontrada
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
