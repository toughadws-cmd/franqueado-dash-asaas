import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Matricula } from '@/hooks/useMatriculas';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface RecentMatriculasProps {
  matriculas: Matricula[];
}

// Helper function to parse date string (YYYY-MM-DD) to local Date
const parseDateString = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export function RecentMatriculas({ matriculas }: RecentMatriculasProps) {
  const recentMatriculas = matriculas.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30 }}
      viewport={{ once: false, amount: 0.2, margin: "-30px" }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <Card className="transition-all duration-300 hover:shadow-lg">
        <CardHeader>
          <CardTitle className="text-lg">Matrículas Recentes</CardTitle>
        </CardHeader>
        <CardContent>
          {recentMatriculas.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Nenhuma matrícula registrada ainda.
            </p>
          ) : (
            <div className="space-y-4">
              {recentMatriculas.map((matricula, index) => (
                <motion.div
                  key={matricula.id}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  viewport={{ once: false, amount: 0.5 }}
                  transition={{ 
                    duration: 0.4, 
                    delay: index * 0.08,
                    ease: [0.25, 0.46, 0.45, 0.94]
                  }}
                  whileHover={{ 
                    scale: 1.01, 
                    backgroundColor: 'hsl(var(--muted) / 0.5)',
                    transition: { duration: 0.2 }
                  }}
                  className="flex items-center justify-between rounded-lg border p-3 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="gradient-primary text-white">
                        {matricula.escola_nome || 'Escola não identificada'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Por {matricula.registrador_nome || 'Usuário desconhecido'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {format(parseDateString(matricula.data_matricula), "dd 'de' MMM", { locale: ptBR })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(matricula.created_at), 'HH:mm', { locale: ptBR })}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
