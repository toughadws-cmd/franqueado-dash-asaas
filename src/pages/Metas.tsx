import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, ChevronLeft, ChevronRight } from 'lucide-react';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { MetasTable } from '@/components/metas/MetasTable';
import { MetaFormDialog } from '@/components/metas/MetaFormDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useMetas } from '@/hooks/useMetas';
import { useEscolas } from '@/hooks/useEscolas';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export default function Metas() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { 
    metas, 
    loading, 
    updateMeta, 
    deleteMeta, 
    upsertMetas,
    getMetaGeral,
    getEscolasAtingiram,
    getEscolasEmRisco,
  } = useMetas({ mes: selectedMonth, ano: selectedYear });
  
  const { escolas } = useEscolas();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
    if (!authLoading && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, authLoading, isAdmin, navigate]);

  const handlePreviousMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((prev) => prev - 1);
    } else {
      setSelectedMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((prev) => prev + 1);
    } else {
      setSelectedMonth((prev) => prev + 1);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const { totalMeta, totalRealizado, percentual } = getMetaGeral();
  const escolasAtingiram = getEscolasAtingiram();
  const escolasEmRisco = getEscolasEmRisco();

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Target className="h-8 w-8 text-primary" />
              Metas de Matrículas
            </h1>
            <p className="text-muted-foreground">
              Gerencie as metas mensais de cada escola
            </p>
          </div>
          <MetaFormDialog
            escolas={escolas}
            existingMetas={metas}
            currentMonth={selectedMonth}
            currentYear={selectedYear}
            onSave={upsertMetas}
          />
        </div>

        {/* Month selector */}
        <div className="flex items-center justify-center gap-4">
          <Button variant="outline" size="icon" onClick={handlePreviousMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-lg font-semibold min-w-[180px] text-center">
            {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
          </div>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Summary cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Meta Geral
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalMeta}</div>
              <p className="text-xs text-muted-foreground">matrículas</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Realizado
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalRealizado}</div>
              <p className="text-xs text-muted-foreground">matrículas</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Atingimento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{percentual}%</div>
              <Progress value={Math.min(percentual, 100)} className="h-2 mt-2" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Status das Escolas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-4">
                <div>
                  <span className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {escolasAtingiram}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">atingiram</span>
                </div>
                <div>
                  <span className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {escolasEmRisco}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">em risco</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Metas table */}
        <Card>
          <CardHeader>
            <CardTitle>Metas por Escola</CardTitle>
          </CardHeader>
          <CardContent>
            <MetasTable
              metas={metas}
              onUpdateMeta={updateMeta}
              onDeleteMeta={deleteMeta}
            />
          </CardContent>
        </Card>
      </div>
    </MatricloudLayout>
  );
}
