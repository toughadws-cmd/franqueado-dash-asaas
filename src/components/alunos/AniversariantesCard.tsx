import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Cake } from 'lucide-react';

interface AniversariantesCardProps {
  alunos: { nome: string; data_nascimento: string | null; status: string }[];
  equipe: { nome: string; data_nascimento?: string | null }[];
}

export function AniversariantesCard({ alunos, equipe }: AniversariantesCardProps) {
  const mesAtual = new Date().getMonth() + 1;

  const aniversariantes = useMemo(() => {
    const results: { nome: string; dia: number; tipo: 'Aluno' | 'Equipe' }[] = [];

    alunos
      .filter(a => a.status === 'ativo' && a.data_nascimento)
      .forEach(a => {
        const mes = parseInt(a.data_nascimento!.split('-')[1], 10);
        const dia = parseInt(a.data_nascimento!.split('-')[2], 10);
        if (mes === mesAtual) results.push({ nome: a.nome, dia, tipo: 'Aluno' });
      });

    equipe
      .filter(e => e.data_nascimento)
      .forEach(e => {
        const mes = parseInt(e.data_nascimento!.split('-')[1], 10);
        const dia = parseInt(e.data_nascimento!.split('-')[2], 10);
        if (mes === mesAtual) results.push({ nome: e.nome, dia, tipo: 'Equipe' });
      });

    return results.sort((a, b) => a.dia - b.dia);
  }, [alunos, equipe, mesAtual]);

  const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Cake className="h-4 w-4 text-primary" />
          Aniversariantes de {meses[mesAtual - 1]} ({aniversariantes.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {aniversariantes.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-2">Nenhum aniversariante este mês</p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {aniversariantes.map((a, i) => (
              <div key={i} className="flex items-center justify-between text-sm py-1.5 border-b border-border/40 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="text-lg">🎂</span>
                  <span className="font-medium text-foreground">{a.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Dia {a.dia}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${a.tipo === 'Equipe' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {a.tipo}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
