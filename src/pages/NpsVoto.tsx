import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import logoImg from '@/assets/logo-dark.png';

const emojis = [
  { emoji: '😡', label: 'Péssima' },
  { emoji: '😞', label: 'Ruim' },
  { emoji: '😐', label: 'Regular' },
  { emoji: '🙂', label: 'Boa' },
  { emoji: '😊', label: 'Ótima' },
  { emoji: '🤩', label: 'Excelente' },
];

export default function NpsVoto() {
  const { token } = useParams<{ token: string }>();
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    supabase
      .from('reunioes_franqueados')
      .select('nps_respondido_at')
      .eq('nps_token', token)
      .single()
      .then(({ data, error: err }) => {
        if (err || !data) {
          setError('Link de avaliação não encontrado.');
        } else if ((data as any).nps_respondido_at) {
          setAlreadyVoted(true);
        }
        setLoading(false);
      });
  }, [token]);

  const handleSubmit = async () => {
    if (selected === null || !token) return;
    setSubmitting(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/nps-vote`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, nota: selected }),
        }
      );
      const result = await res.json();
      if (res.ok) {
        setSubmitted(true);
      } else {
        setError(result.error || 'Erro ao enviar avaliação.');
      }
    } catch {
      setError('Erro de conexão.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #161128 0%, #1e1640 50%, #2a1f5e 100%)' }}>
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'linear-gradient(135deg, #161128 0%, #1e1640 50%, #2a1f5e 100%)' }}
    >
      {/* Subtle animated glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 h-full w-full rounded-full opacity-20 blur-[120px]" style={{ background: 'radial-gradient(circle, #7c3aed 0%, transparent 70%)' }} />
        <div className="absolute -bottom-1/2 -right-1/2 h-full w-full rounded-full opacity-15 blur-[120px]" style={{ background: 'radial-gradient(circle, #6d28d9 0%, transparent 70%)' }} />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-8 text-center shadow-2xl backdrop-blur-xl">
          <img src={logoImg} alt="Fivecloud" className="mx-auto mb-6 h-10" />

          {error ? (
            <div className="space-y-3">
              <p className="text-lg font-medium text-red-400">{error}</p>
            </div>
          ) : alreadyVoted ? (
            <div className="space-y-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20">
                <Check className="h-8 w-8 text-emerald-400" />
              </div>
              <p className="text-lg font-medium text-white">Avaliação já realizada!</p>
              <p className="text-sm text-white/60">Obrigado pelo seu feedback.</p>
            </div>
          ) : submitted ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="text-5xl">{emojis[selected!].emoji}</div>
              <p className="text-lg font-medium text-white">Obrigado pela sua avaliação!</p>
              <p className="text-sm text-white/60">Seu feedback é muito importante para nós.</p>
            </motion.div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-xl font-bold text-white">Como foi a reunião?</h1>
                <p className="mt-1 text-sm text-white/50">Toque no emoji que melhor representa sua experiência</p>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-6">
                {emojis.map((item, i) => (
                  <motion.button
                    key={i}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelected(i)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 transition-all ${
                      selected === i
                        ? 'border-purple-400 bg-purple-500/20 shadow-lg shadow-purple-500/20'
                        : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-3xl">{item.emoji}</span>
                    <span className={`text-[11px] font-medium ${selected === i ? 'text-purple-300' : 'text-white/50'}`}>
                      {item.label}
                    </span>
                  </motion.button>
                ))}
              </div>

              <Button
                className="w-full border-0 bg-gradient-to-r from-purple-600 to-violet-600 text-white hover:from-purple-500 hover:to-violet-500 shadow-lg shadow-purple-500/25"
                size="lg"
                disabled={selected === null || submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Enviando...' : 'Enviar Avaliação'}
              </Button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
