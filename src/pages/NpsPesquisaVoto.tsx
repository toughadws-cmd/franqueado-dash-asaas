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

const questions = [
  { key: 'nota_pedagogico', label: 'Avalie nosso suporte pedagógico' },
  { key: 'nota_comercial', label: 'Avalie nosso suporte comercial' },
  { key: 'nota_marketing', label: 'Avalie as postagens que estão sendo enviadas' },
  { key: 'nota_satisfacao_marca', label: 'Você está feliz como franqueado(a) Five?' },
];

export default function NpsPesquisaVoto() {
  const { token } = useParams<{ token: string }>();
  const [answers, setAnswers] = useState<Record<string, number | null>>({
    nota_pedagogico: null,
    nota_comercial: null,
    nota_marketing: null,
    nota_satisfacao_marca: null,
  });
  const [submitted, setSubmitted] = useState(false);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) { setError('Link inválido.'); setLoading(false); return; }
    supabase.from('nps_pesquisas').select('id, respondido_at').eq('token', token).single()
      .then(({ data, error: e }) => {
        if (e || !data) setError('Link de pesquisa não encontrado.');
        else if (data.respondido_at) setAlreadyVoted(true);
        setLoading(false);
      });
  }, [token]);

  const allAnswered = Object.values(answers).every(v => v !== null);

  const handleSubmit = async () => {
    if (!allAnswered || !token) return;
    setSubmitting(true);
    try {
      const res = await supabase.functions.invoke('nps-pesquisa-vote', {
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
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl"
      >
        <div className="mb-6 flex justify-center">
          <img src={logoImg} alt="Fivecloud" className="h-8 object-contain" />
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <AlertCircle className="h-12 w-12 text-red-400" />
            <p className="text-white/80">{error}</p>
          </div>
        ) : alreadyVoted ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-400" />
            <h2 className="text-xl font-bold text-white">Pesquisa já respondida</h2>
            <p className="text-white/60">Obrigado pelo seu feedback!</p>
          </div>
        ) : submitted ? (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-3 text-center">
            <CheckCircle2 className="h-14 w-14 text-emerald-400" />
            <h2 className="text-xl font-bold text-white">Obrigado!</h2>
            <p className="text-white/60">Sua avaliação foi registrada com sucesso.</p>
          </motion.div>
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-bold text-white">Pesquisa de Satisfação</h1>
              <p className="mt-1 text-sm text-white/50">Avalie cada área de 0 a 5</p>
            </div>

            {questions.map((q) => (
              <div key={q.key} className="space-y-2">
                <p className="text-sm font-medium text-white/90">{q.label}</p>
                <div className="flex gap-2 justify-center">
                  {emojis.map((e, i) => (
                    <motion.button
                      key={i}
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setAnswers(prev => ({ ...prev, [q.key]: i }))}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl transition-all ${
                        answers[q.key] === i
                          ? 'bg-purple-500/40 ring-2 ring-purple-400 shadow-lg shadow-purple-500/20'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {e.emoji}
                    </motion.button>
                  ))}
                </div>
                {answers[q.key] !== null && (
                  <p className="text-center text-xs text-purple-300">{emojis[answers[q.key]!].label}</p>
                )}
              </div>
            ))}

            <Button
              onClick={handleSubmit}
              disabled={!allAnswered || submitting}
              className="w-full bg-gradient-to-r from-purple-600 to-violet-600 text-white hover:from-purple-700 hover:to-violet-700 disabled:opacity-50"
            >
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enviando...</> : 'Enviar Avaliação'}
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
