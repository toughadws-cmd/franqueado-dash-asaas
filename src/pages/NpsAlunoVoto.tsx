import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import logoImg from '@/assets/logo-dark.png';

const emojis = [
  { emoji: '😡', label: 'Péssimo' },
  { emoji: '😞', label: 'Ruim' },
  { emoji: '😐', label: 'Regular' },
  { emoji: '🙂', label: 'Bom' },
  { emoji: '😄', label: 'Ótimo' },
  { emoji: '🤩', label: 'Excelente' },
];

interface Question {
  key: string;
  label: string;
  type: 'emoji' | 'boolean';
}

const questions: Question[] = [
  { key: 'recomendaria', label: 'Você recomendaria nossa escola para outras pessoas?', type: 'boolean' },
  { key: 'nota_professor', label: 'O quão satisfeito você está com o seu professor?', type: 'emoji' },
  { key: 'nota_estrutura', label: 'Como está a estrutura e a limpeza da sua escola?', type: 'emoji' },
  { key: 'nota_metodologia', label: 'O quão satisfeito você está com a nossa metodologia?', type: 'emoji' },
  { key: 'aprende', label: 'Você aprende estudando na Five?', type: 'boolean' },
];

export default function NpsAlunoVoto() {
  const { token } = useParams<{ token: string }>();
  const [answers, setAnswers] = useState<Record<string, number | boolean | null>>({
    recomendaria: null,
    nota_professor: null,
    nota_estrutura: null,
    nota_metodologia: null,
    aprende: null,
  });
  const [submitted, setSubmitted] = useState(false);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) { setError('Link inválido.'); setLoading(false); return; }
    supabase.from('nps_alunos' as any).select('id, respondido_at').eq('token', token).single()
      .then(({ data, error: e }: any) => {
        if (e || !data) setError('Pesquisa não encontrada.');
        else if (data.respondido_at) setAlreadyVoted(true);
        setLoading(false);
      });
  }, [token]);

  const allAnswered = Object.values(answers).every(v => v !== null);

  const handleSubmit = async () => {
    if (!allAnswered || !token) return;
    setSubmitting(true);
    try {
      const res = await supabase.functions.invoke('nps-aluno-vote', {
        body: { token, ...answers },
      });
      if (res.error || res.data?.error) {
        setError(res.data?.error || 'Erro ao enviar.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('Erro ao enviar avaliação.');
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: 'linear-gradient(135deg, #161128, #1e1640)' }}>
        <Loader2 className="h-8 w-8 animate-spin text-purple-300" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4" style={{ background: 'linear-gradient(135deg, #161128, #1e1640)' }}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 space-y-6"
      >
        <div className="text-center">
          <img src={logoImg} alt="Five" className="mx-auto h-10 mb-4" />
          <h1 className="text-xl font-bold text-white">Pesquisa de Satisfação</h1>
          <p className="text-sm text-purple-200/70">Sua opinião é muito importante para nós!</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/20 p-3 text-red-200">
            <AlertCircle className="h-5 w-5" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {alreadyVoted && (
          <div className="text-center py-8">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-400 mb-3" />
            <p className="text-white font-medium">Esta pesquisa já foi respondida.</p>
            <p className="text-purple-200/60 text-sm mt-1">Obrigado pela sua participação!</p>
          </div>
        )}

        {submitted && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-8">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-400 mb-3" />
            <p className="text-white font-medium text-lg">Obrigado pela sua avaliação!</p>
            <p className="text-purple-200/60 text-sm mt-1">Suas respostas nos ajudam a melhorar.</p>
          </motion.div>
        )}

        {!alreadyVoted && !submitted && !error && (
          <div className="space-y-6">
            {questions.map((q, qi) => (
              <motion.div
                key={q.key}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: qi * 0.1 }}
                className="space-y-3"
              >
                <p className="text-sm font-medium text-white">{qi + 1}. {q.label}</p>

                {q.type === 'emoji' ? (
                  <div className="flex justify-center gap-2">
                    {emojis.map((e, i) => (
                      <button
                        key={i}
                        onClick={() => setAnswers(a => ({ ...a, [q.key]: i }))}
                        className={`
                          flex flex-col items-center gap-1 rounded-xl p-2 transition-all
                          ${answers[q.key] === i
                            ? 'bg-purple-500/30 scale-110 ring-2 ring-purple-400/50'
                            : 'hover:bg-white/5 hover:scale-105'}
                        `}
                      >
                        <span className="text-2xl">{e.emoji}</span>
                        <span className="text-[10px] text-purple-200/60">{e.label}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-center gap-3">
                    {[
                      { value: true, label: 'Sim', emoji: '👍' },
                      { value: false, label: 'Não', emoji: '👎' },
                    ].map(opt => (
                      <button
                        key={String(opt.value)}
                        onClick={() => setAnswers(a => ({ ...a, [q.key]: opt.value }))}
                        className={`
                          flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-medium transition-all
                          ${answers[q.key] === opt.value
                            ? 'bg-purple-500/30 text-white ring-2 ring-purple-400/50 scale-105'
                            : 'bg-white/5 text-purple-200/70 hover:bg-white/10'}
                        `}
                      >
                        <span className="text-lg">{opt.emoji}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}

            <Button
              onClick={handleSubmit}
              disabled={!allAnswered || submitting}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-medium py-3"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {submitting ? 'Enviando...' : 'Enviar Avaliação'}
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
