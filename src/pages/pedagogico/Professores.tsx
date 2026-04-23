import { useMemo, useEffect, useState } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useTurmas } from '@/hooks/useTurmas';
import { useAlunos } from '@/hooks/useAlunos';
import { usePresencas } from '@/hooks/usePresencas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { ProfessorDetailDialog } from '@/components/pedagogico/ProfessorDetailDialog';

interface ProfessorInfo {
  user_id: string;
  nome: string;
  turmasCount: number;
  alunosCount: number;
  presencaPerc: number;
}

export default function Professores() {
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { turmas: allTurmas, turmaAlunos } = useTurmas();
  const turmas = useMemo(() => filterByEscola(allTurmas), [allTurmas, filterByEscola]);
  const { alunos } = useAlunos();
  const { presencas, fetchPresencas } = usePresencas();
  const { cursos, livros } = usePedCursos();
  const { escolaIds } = useAuth();
  const [profiles, setProfiles] = useState<{ user_id: string; nome: string }[]>([]);
  const [selectedProfessor, setSelectedProfessor] = useState<{ user_id: string; nome: string } | null>(null);

  useEffect(() => {
    fetchPresencas();
    const fetchProfiles = async () => {
      if (escolaIds.length > 0) {
        const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: escolaIds });
        if (data) setProfiles(data);
      } else {
        const { data } = await supabase.from('profiles').select('user_id, nome');
        if (data) setProfiles(data);
      }
    };
    fetchProfiles();
  }, [escolaIds]);

  const professores = useMemo<ProfessorInfo[]>(() => {
    const profIds = [...new Set(turmas.filter(t => t.professor_id).map(t => t.professor_id!))];
    return profIds.map(pid => {
      const prof = profiles.find(p => p.user_id === pid);
      const profTurmas = turmas.filter(t => t.professor_id === pid);
      const profTurmaIds = profTurmas.map(t => t.id);
      const alunosIds = [...new Set(turmaAlunos.filter(ta => profTurmaIds.includes(ta.turma_id) && ta.status === 'ativo').map(ta => ta.aluno_id))];
      const profPresencas = presencas.filter(p => profTurmaIds.includes(p.turma_id));
      const presencaPerc = profPresencas.length > 0
        ? (profPresencas.filter(p => p.presente).length / profPresencas.length) * 100
        : 0;
      return {
        user_id: pid,
        nome: prof?.nome || 'Professor',
        turmasCount: profTurmas.length,
        alunosCount: alunosIds.length,
        presencaPerc,
      };
    }).sort((a, b) => b.turmasCount - a.turmasCount);
  }, [turmas, turmaAlunos, presencas, profiles]);

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4 flex-wrap">
          <h1 className="text-2xl font-bold text-foreground">Professores</h1>
          <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {professores.map((prof) => (
            <Card
              key={prof.user_id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setSelectedProfessor({ user_id: prof.user_id, nome: prof.nome })}
            >
              <CardContent className="p-4 space-y-2">
                <h3 className="font-semibold text-foreground">{prof.nome}</h3>
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="secondary">📚 {prof.turmasCount} turmas</Badge>
                  <Badge variant="secondary">👥 {prof.alunosCount} alunos</Badge>
                  <Badge variant={prof.presencaPerc >= 80 ? 'default' : 'destructive'}>
                    ✅ {prof.presencaPerc.toFixed(0)}% presença
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
          {professores.length === 0 && (
            <p className="text-muted-foreground col-span-full text-center py-8">
              Nenhum professor encontrado. Atribua professores às turmas para vê-los aqui.
            </p>
          )}
        </div>
      </div>

      <ProfessorDetailDialog
        open={!!selectedProfessor}
        onOpenChange={(open) => { if (!open) setSelectedProfessor(null); }}
        professor={selectedProfessor}
        turmas={turmas}
        turmaAlunos={turmaAlunos}
        alunos={alunos}
        presencas={presencas}
        cursos={cursos}
        livros={livros}
      />
    </PedagogicoLayout>
  );
}
