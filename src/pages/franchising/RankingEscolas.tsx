import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Users, UserMinus, DollarSign, Receipt, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Metric = "ativos" | "cancelamentos" | "faturamento" | "ticket" | "faltas";

const metrics: { key: Metric; label: string; icon: React.ElementType }[] = [
  { key: "ativos", label: "Alunos Ativos", icon: Users },
  { key: "cancelamentos", label: "Cancelamentos", icon: UserMinus },
  { key: "faturamento", label: "Receita Mensal", icon: DollarSign },
  { key: "ticket", label: "Ticket Médio", icon: Receipt },
  { key: "faltas", label: "Faltas", icon: UserX },
];

const meses = [
  { value: "1", label: "Janeiro" },
  { value: "2", label: "Fevereiro" },
  { value: "3", label: "Março" },
  { value: "4", label: "Abril" },
  { value: "5", label: "Maio" },
  { value: "6", label: "Junho" },
  { value: "7", label: "Julho" },
  { value: "8", label: "Agosto" },
  { value: "9", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
];

const currentMonth = new Date().getMonth() + 1;
const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

export default function RankingEscolas() {
  const [metric, setMetric] = useState<Metric>("ativos");
  const [mesFilter, setMesFilter] = useState<string>(String(currentMonth));
  const [anoFilter, setAnoFilter] = useState<string>(String(currentYear));
  const [periodoTipo, setPeriodoTipo] = useState<"mes" | "ano">("mes");

  const selectedMes = parseInt(mesFilter);
  const selectedAno = parseInt(anoFilter);

  const { data: escolas } = useQuery({
    queryKey: ["escolas-ranking-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("escolas")
        .select("id, nome")
        .eq("ativa", true);
      if (error) throw error;
      return data;
    },
  });

  const { data: alunos, isLoading: loadingAlunos } = useQuery({
    queryKey: ["ranking-alunos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alunos")
        .select("escola_id, status");
      if (error) throw error;
      return data;
    },
  });

  const { data: receitas, isLoading: loadingReceitas } = useQuery({
    queryKey: ["ranking-receitas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("receitas")
        .select("escola_id, valor, cancelado, mes_referencia, ano_referencia");
      if (error) throw error;
      return data;
    },
  });

  const { data: contratos, isLoading: loadingContratos } = useQuery({
    queryKey: ["ranking-contratos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select("escola_id, valor_mensalidade, status");
      if (error) throw error;
      return data;
    },
  });

  const { data: turmas, isLoading: loadingTurmas } = useQuery({
    queryKey: ["ranking-turmas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("turmas")
        .select("id, escola_id");
      if (error) throw error;
      return data;
    },
  });

  const { data: presencas, isLoading: loadingPresencas } = useQuery({
    queryKey: ["ranking-presencas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("presencas")
        .select("turma_id, presente, data_aula");
      if (error) throw error;
      return data;
    },
  });

  const isLoading = loadingAlunos || loadingReceitas || loadingContratos || loadingTurmas || loadingPresencas;

  const turmaEscolaMap = useMemo(() => {
    if (!turmas) return new Map<string, string>();
    return new Map(turmas.map((t) => [t.id, t.escola_id]));
  }, [turmas]);

  const ranking = useMemo(() => {
    if (!escolas) return [];

    const result: { id: string; nome: string; value: number }[] = [];

    escolas.forEach((escola) => {
      let value = 0;

      if (metric === "ativos") {
        value = (alunos ?? []).filter(
          (a) => a.escola_id === escola.id && a.status === "ativo"
        ).length;
      } else if (metric === "cancelamentos") {
        value = (alunos ?? []).filter(
          (a) => a.escola_id === escola.id && a.status === "cancelado"
        ).length;
      } else if (metric === "faturamento") {
        value = (contratos ?? [])
          .filter((c) => c.escola_id === escola.id && c.status === "ativo")
          .reduce((sum, c) => sum + (c.valor_mensalidade ?? 0), 0);
      } else if (metric === "ticket") {
        const ativos = (contratos ?? []).filter(
          (c) => c.escola_id === escola.id && c.status === "ativo"
        );
        value =
          ativos.length > 0
            ? ativos.reduce((sum, c) => sum + (c.valor_mensalidade ?? 0), 0) /
              ativos.length
            : 0;
      } else if (metric === "faltas") {
        value = (presencas ?? []).filter((p) => {
          if (p.presente) return false;
          const escolaId = turmaEscolaMap.get(p.turma_id);
          if (escolaId !== escola.id) return false;
          if (p.data_aula) {
            const d = new Date(p.data_aula + "T00:00:00");
            if (d.getFullYear() !== selectedAno) return false;
            if (periodoTipo === "mes" && d.getMonth() + 1 !== selectedMes) return false;
          }
          return true;
        }).length;
      }

      result.push({ id: escola.id, nome: escola.nome, value });
    });

    return result.sort((a, b) => b.value - a.value);
  }, [escolas, alunos, receitas, contratos, presencas, turmaEscolaMap, metric, selectedMes, selectedAno, periodoTipo]);

  const formatValue = (v: number) => {
    if (metric === "faturamento" || metric === "ticket") {
      return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }
    return v.toString();
  };

  const metricLabel = metrics.find((m) => m.key === metric)?.label ?? "";

  return (
    <div className="space-y-6 p-4 md:p-6">
      <h1 className="text-2xl font-bold text-foreground">Ranking de Escolas</h1>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground font-medium">Período</span>
          <Select value={periodoTipo} onValueChange={(v) => setPeriodoTipo(v as "mes" | "ano")}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mes">Mês</SelectItem>
              <SelectItem value="ano">Ano</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {periodoTipo === "mes" && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground font-medium">Mês</span>
            <Select value={mesFilter} onValueChange={setMesFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {meses.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground font-medium">Ano</span>
          <Select value={anoFilter} onValueChange={setAnoFilter}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {metrics.map((m) => {
          const Icon = m.icon;
          const active = metric === m.key;
          return (
            <Button
              key={m.key}
              variant={active ? "default" : "outline"}
              size="sm"
              className="gap-2"
              onClick={() => setMetric(m.key)}
            >
              <Icon className="h-4 w-4" />
              {m.label}
            </Button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{metricLabel}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Escola</TableHead>
                  <TableHead className="text-right">{metricLabel}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ranking.map((item, idx) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {idx < 3 ? (
                        <Badge
                          variant={idx === 0 ? "default" : "secondary"}
                          className="w-8 justify-center"
                        >
                          {idx + 1}º
                        </Badge>
                      ) : (
                        <span className="pl-2 text-muted-foreground">{idx + 1}º</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{item.nome}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatValue(item.value)}
                    </TableCell>
                  </TableRow>
                ))}
                {ranking.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      Nenhuma escola encontrada.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
