import { useState, useMemo } from "react";
import { PedagogicoLayout } from "@/components/layout/PedagogicoLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Trophy, Users, TrendingUp, Award, Star } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolas } from "@/hooks/useEscolas";
import { subDays, startOfMonth, format } from "date-fns";

interface ProfessorMetrics {
  userId: string;
  nome: string;
  avatarUrl: string | null;
  escolaNome: string;
  escolaId: string;
  attendanceRate: number;
  testAvg: number;
  retentionRate: number;
  npsScore: number;
  feedbackRate: number;
  finalScore: number;
}

export default function RankingProfessores() {
  const { isAdmin } = useAuth();
  const { escolas } = useEscolas();
  const [periodo, setPeriodo] = useState("all");
  const [escolaFilter, setEscolaFilter] = useState("all");

  const dateFilter = useMemo(() => {
    const now = new Date();
    if (periodo === "month") return startOfMonth(now);
    if (periodo === "30d") return subDays(now, 30);
    return null;
  }, [periodo]);

  // Fetch professors via SECURITY DEFINER (national scope)
  const { data: professors } = useQuery({
    queryKey: ["ranking-professors-national"],
    queryFn: async () => {
      const { data: profilesData } = await supabase.rpc("get_profiles_for_ranking");
      if (!profilesData) return [];
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "professor");
      const profIds = new Set((roles || []).map((r: any) => r.user_id));
      // Fetch primary escola per professor
      const userIds = (profilesData as any[]).filter(p => profIds.has(p.user_id)).map(p => p.user_id);
      const escolasByUser = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: ues } = await supabase
          .from("usuario_escolas")
          .select("user_id, escola_id")
          .in("user_id", userIds);
        (ues || []).forEach((ue: any) => {
          if (!escolasByUser.has(ue.user_id)) escolasByUser.set(ue.user_id, ue.escola_id);
        });
      }
      return (profilesData as any[])
        .filter(p => profIds.has(p.user_id))
        .map(p => ({
          user_id: p.user_id,
          nome: p.nome,
          avatar_url: p.avatar_url,
          escola_id: escolasByUser.get(p.user_id) || null,
        }));
    },
  });

  // Fetch aggregated metrics via SECURITY DEFINER RPC (national scope)
  const { data: metrics } = useQuery({
    queryKey: ["ranking-metrics-national", periodo],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_ranking_professores_data", {
        _date_from: dateFilter ? dateFilter.toISOString() : null,
      });
      if (error) {
        console.error("get_ranking_professores_data error", error);
        return [];
      }
      return data || [];
    },
  });

  // NPS by escola (no PII, aggregated by escola)
  const { data: npsData } = useQuery({
    queryKey: ["ranking-nps", periodo],
    queryFn: async () => {
      let q = supabase
        .from("nps_alunos" as any)
        .select("escola_id, nota_professor, respondido_at")
        .not("nota_professor", "is", null);
      if (dateFilter) q = q.gte("respondido_at", dateFilter.toISOString());
      const { data } = await q;
      return (data || []) as any[];
    },
  });

  const rankings = useMemo<ProfessorMetrics[]>(() => {
    if (!professors || !metrics) return [];

    const escolaMap = new Map(escolas.map((e) => [e.id, e.nome]));
    const metricsMap = new Map<string, any>();
    (metrics as any[]).forEach((m) => metricsMap.set(m.user_id, m));

    return professors
      .map((prof: any) => {
        if (escolaFilter !== "all" && prof.escola_id !== escolaFilter) return null;
        const m = metricsMap.get(prof.user_id) || {
          total_presencas: 0, total_presentes: 0,
          total_provas: 0, soma_notas: 0,
          total_alunos: 0, alunos_ativos: 0,
          unique_feedback_steps: 0, total_steps_esperados: 0,
        };

        const attendanceRate = m.total_presencas > 0
          ? (Number(m.total_presentes) / Number(m.total_presencas)) * 100
          : 0;

        const testAvg = m.total_provas > 0
          ? (Number(m.soma_notas) / Number(m.total_provas)) * 10
          : 0;

        const retentionRate = m.total_alunos > 0
          ? (Number(m.alunos_ativos) / Number(m.total_alunos)) * 100
          : 0;

        const profNps = npsData?.filter((n: any) => n.escola_id === prof.escola_id) || [];
        const npsScore = profNps.length > 0
          ? (profNps.reduce((s: number, n: any) => s + (Number(n.nota_professor) || 0), 0) / profNps.length) * 10
          : 0;

        const feedbackRate = m.total_steps_esperados > 0
          ? Math.min((Number(m.unique_feedback_steps) / Number(m.total_steps_esperados)) * 100, 100)
          : 0;

        const finalScore =
          attendanceRate * 0.25 +
          testAvg * 0.25 +
          retentionRate * 0.20 +
          npsScore * 0.15 +
          feedbackRate * 0.15;

        return {
          userId: prof.user_id,
          nome: prof.nome,
          avatarUrl: prof.avatar_url,
          escolaNome: escolaMap.get(prof.escola_id || "") || "—",
          escolaId: prof.escola_id || "",
          attendanceRate: Math.round(attendanceRate * 10) / 10,
          testAvg: Math.round(testAvg * 10) / 10,
          retentionRate: Math.round(retentionRate * 10) / 10,
          npsScore: Math.round(npsScore * 10) / 10,
          feedbackRate: Math.round(feedbackRate * 10) / 10,
          finalScore: Math.round(finalScore * 10) / 10,
        } as ProfessorMetrics;
      })
      .filter(Boolean)
      .sort((a, b) => b!.finalScore - a!.finalScore) as ProfessorMetrics[];
  }, [professors, metrics, npsData, escolas, escolaFilter]);

  const top3 = rankings.slice(0, 3);
  const avgScore = rankings.length > 0 ? Math.round((rankings.reduce((s, r) => s + r.finalScore, 0) / rankings.length) * 10) / 10 : 0;
  const bestScore = rankings[0]?.finalScore || 0;

  const getInitials = (name: string) => name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  const podiumColors = [
    { ring: "ring-yellow-400", bg: "bg-gradient-to-b from-yellow-400/20 to-yellow-500/5", badge: "bg-yellow-400 text-yellow-900" },
    { ring: "ring-slate-300", bg: "bg-gradient-to-b from-slate-300/20 to-slate-400/5", badge: "bg-slate-300 text-slate-800" },
    { ring: "ring-amber-600", bg: "bg-gradient-to-b from-amber-600/20 to-amber-700/5", badge: "bg-amber-600 text-white" },
  ];

  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
  const podiumHeights = ["h-28", "h-36", "h-24"];
  const podiumPositions = top3.length >= 3 ? [1, 0, 2] : [0, 1, 2];

  return (
    <PedagogicoLayout>
      <div className="space-y-6 p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-500" />
              Ranking Nacional de Professores
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Score baseado em 5 métricas ponderadas
            </p>
          </div>
          <div className="flex gap-2">
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo período</SelectItem>
                <SelectItem value="month">Mês atual</SelectItem>
                <SelectItem value="30d">Últimos 30 dias</SelectItem>
              </SelectContent>
            </Select>
            {isAdmin && (
              <Select value={escolaFilter} onValueChange={setEscolaFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Escola" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as escolas</SelectItem>
                  {escolas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2.5">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{rankings.length}</p>
                <p className="text-xs text-muted-foreground">Professores</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2.5">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{avgScore}</p>
                <p className="text-xs text-muted-foreground">Média Geral</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-yellow-500/10 p-2.5">
                <Award className="h-5 w-5 text-yellow-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{bestScore}</p>
                <p className="text-xs text-muted-foreground">Melhor Score</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Podium */}
        {top3.length > 0 && (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-end justify-center gap-4 md:gap-8">
                {podiumOrder.map((prof, idx) => {
                  if (!prof) return null;
                  const posIdx = podiumPositions[idx];
                  const colors = podiumColors[posIdx];
                  const height = podiumHeights[idx];
                  const position = posIdx + 1;
                  return (
                    <div key={prof.userId} className="flex flex-col items-center gap-2">
                      <div className="relative">
                        <Avatar className={`h-16 w-16 ring-4 ${colors.ring}`}>
                          <AvatarImage src={prof.avatarUrl || undefined} />
                          <AvatarFallback className="bg-muted text-foreground font-bold">
                            {getInitials(prof.nome)}
                          </AvatarFallback>
                        </Avatar>
                        <span className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${colors.badge}`}>
                          {position}º
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground text-center max-w-[100px] truncate">{prof.nome.split(" ")[0]}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[100px]">{prof.escolaNome}</p>
                      <p className="text-lg font-bold text-primary">{prof.finalScore}</p>
                      <div className={`${height} w-20 rounded-t-lg ${colors.bg} border border-border/50`} />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Classificação Completa</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4">#</th>
                  <th className="pb-3 pr-4">Professor</th>
                  <th className="pb-3 pr-4">Escola</th>
                  <th className="pb-3 pr-2 text-center">Frequência<br /><span className="text-[10px] font-normal">25%</span></th>
                  <th className="pb-3 pr-2 text-center">Provas<br /><span className="text-[10px] font-normal">25%</span></th>
                  <th className="pb-3 pr-2 text-center">Retenção<br /><span className="text-[10px] font-normal">20%</span></th>
                  <th className="pb-3 pr-2 text-center">NPS<br /><span className="text-[10px] font-normal">15%</span></th>
                  <th className="pb-3 pr-2 text-center">Feedbacks<br /><span className="text-[10px] font-normal">15%</span></th>
                  <th className="pb-3 text-center font-bold">Score</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((prof, idx) => (
                  <tr key={prof.userId} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="py-3 pr-4 font-bold text-muted-foreground">{idx + 1}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={prof.avatarUrl || undefined} />
                          <AvatarFallback className="bg-muted text-xs">{getInitials(prof.nome)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-foreground">{prof.nome}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{prof.escolaNome}</td>
                    <td className="py-3 pr-2 text-center">
                      <MetricBadge value={prof.attendanceRate} />
                    </td>
                    <td className="py-3 pr-2 text-center">
                      <MetricBadge value={prof.testAvg} />
                    </td>
                    <td className="py-3 pr-2 text-center">
                      <MetricBadge value={prof.retentionRate} />
                    </td>
                    <td className="py-3 pr-2 text-center">
                      <MetricBadge value={prof.npsScore} />
                    </td>
                    <td className="py-3 pr-2 text-center">
                      <MetricBadge value={prof.feedbackRate} />
                    </td>
                    <td className="py-3 text-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-sm font-bold text-primary">
                        <Star className="h-3.5 w-3.5" />
                        {prof.finalScore}
                      </span>
                    </td>
                  </tr>
                ))}
                {rankings.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-muted-foreground">
                      Nenhum professor encontrado
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PedagogicoLayout>
  );
}

function MetricBadge({ value }: { value: number }) {
  const color = value >= 80 ? "text-emerald-600 bg-emerald-500/10" :
    value >= 50 ? "text-yellow-600 bg-yellow-500/10" :
    "text-red-500 bg-red-500/10";
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-semibold ${color}`}>{value}</span>;
}
