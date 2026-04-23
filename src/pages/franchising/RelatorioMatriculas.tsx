import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useEscolas } from "@/hooks/useEscolas";
import { useQuery } from "@tanstack/react-query";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { FileDown, School, BookOpen, Trophy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportSimpleReportPDF } from "@/lib/pdfExport";

type PeriodOption = "current" | "3m" | "6m" | "12m" | "month";

const periodLabels: Record<PeriodOption, string> = {
  current: "Mês Atual",
  month: "Mês Específico",
  "3m": "Últimos 3 meses",
  "6m": "Últimos 6 meses",
  "12m": "Últimos 12 meses",
};

const monthNames = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export default function RelatorioMatriculas() {
  const [period, setPeriod] = useState<PeriodOption>("current");
  const [selectedEscola, setSelectedEscola] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const { escolas } = useEscolas();

  const currentYear = new Date().getFullYear();
  const availableYears = Array.from({ length: 4 }, (_, i) => currentYear - i);

  const dateRange = useMemo(() => {
    const now = new Date();
    let start: Date;
    let end: Date;
    if (period === "month") {
      start = startOfMonth(new Date(selectedYear, selectedMonth - 1));
      end = endOfMonth(new Date(selectedYear, selectedMonth - 1));
    } else {
      end = endOfMonth(now);
      switch (period) {
        case "3m": start = startOfMonth(subMonths(now, 2)); break;
        case "6m": start = startOfMonth(subMonths(now, 5)); break;
        case "12m": start = startOfMonth(subMonths(now, 11)); break;
        default: start = startOfMonth(now);
      }
    }
    return { start: format(start, "yyyy-MM-dd"), end: format(end, "yyyy-MM-dd") };
  }, [period, selectedMonth, selectedYear]);
  const { data: matriculas = [], isLoading } = useQuery({
    queryKey: ["relatorio-matriculas-simples", dateRange, selectedEscola],
    queryFn: async () => {
      let query = supabase
        .from("matriculas")
        .select("id, escola_id, data_matricula, livro_id, is_placeholder, escolas(nome), livros(nome)")
        .eq("is_placeholder", false)
        .gte("data_matricula", dateRange.start)
        .lte("data_matricula", dateRange.end);

      if (selectedEscola !== "all") {
        query = query.eq("escola_id", selectedEscola);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

  const escolaStats = useMemo(() => {
    const map = new Map<string, { escola_nome: string; count: number }>();
    for (const m of matriculas) {
      const nome = (m.escolas as any)?.nome ?? "Desconhecida";
      const cur = map.get(nome) ?? { escola_nome: nome, count: 0 };
      cur.count++;
      map.set(nome, cur);
    }
    return Array.from(map.values());
  }, [matriculas]);

  const livroStats = useMemo(() => {
    const map = new Map<string, { livro_nome: string; count: number }>();
    for (const m of matriculas) {
      const nome = (m.livros as any)?.nome ?? "(sem livro)";
      const cur = map.get(nome) ?? { livro_nome: nome, count: 0 };
      cur.count++;
      map.set(nome, cur);
    }
    return Array.from(map.values());
  }, [matriculas]);

  const topEscola = escolaStats.length > 0
    ? [...escolaStats].sort((a, b) => b.count - a.count)[0]
    : null;

  const handleExport = () => {
    const periodText = period === "month"
      ? `${monthNames[selectedMonth - 1]} ${selectedYear}`
      : periodLabels[period];
    const label = periodText + (selectedEscola !== "all"
      ? ` — ${escolas.find((e) => e.id === selectedEscola)?.nome ?? ""}`
      : " — Todas as Escolas");
    exportSimpleReportPDF(escolaStats, livroStats, label);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Relatório de Matrículas</h1>
          <p className="text-sm text-muted-foreground">PDF simples por escola e livro</p>
        </div>
        <Button onClick={handleExport} disabled={isLoading || matriculas.length === 0} className="gap-2">
          <FileDown className="h-4 w-4" />
          Exportar PDF
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={period} onValueChange={(v) => setPeriod(v as PeriodOption)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(periodLabels).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {period === "month" && (
          <>
            <Select value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthNames.map((name, i) => (
                  <SelectItem key={i} value={String(i + 1)}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}

        <Select value={selectedEscola} onValueChange={setSelectedEscola}>
          <SelectTrigger className="w-[220px]">
            <SelectValue placeholder="Escola" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as Escolas</SelectItem>
            {escolas.filter((e) => e.ativa).map((e) => (
              <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary cards */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Matrículas</p>
                <p className="text-2xl font-bold text-foreground">{matriculas.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <School className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Escolas com Matrículas</p>
                <p className="text-2xl font-bold text-foreground">{escolaStats.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <Trophy className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Top Escola</p>
                <p className="text-lg font-bold text-foreground truncate">
                  {topEscola ? `${topEscola.escola_nome} (${topEscola.count})` : "—"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
