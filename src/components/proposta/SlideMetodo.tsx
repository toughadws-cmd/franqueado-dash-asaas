import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Users, Award, Clock } from "lucide-react";
import { useState, useMemo } from "react";

const pillars = [
  { icon: MessageCircle, title: "Conversação imediata", desc: "Prática de conversação desde a primeira aula. Nossos alunos falam inglês desde o primeiro dia, sem medo e com confiança.", color: "hsla(270, 70%, 60%, 0.8)" },
  { icon: Users, title: "Turmas reduzidas", desc: "No máximo 8 alunos por turma para atenção personalizada. Cada aluno recebe feedback direto e constante.", color: "hsla(160, 60%, 50%, 0.8)" },
  { icon: Award, title: "Materiais premiados", desc: "Material didático reconhecido e premiado internacionalmente. Conteúdo atualizado e dinâmico para todas as idades.", color: "hsla(200, 80%, 55%, 0.8)" },
  { icon: Clock, title: "Aulas 1x na semana · 2h", desc: "Uma aula semanal intensiva de 2 horas para máximo aproveitamento. Formato que cabe na sua rotina.", color: "hsla(38, 80%, 55%, 0.8)" },
];

function FloatingParticles() {
  const particles = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      size: Math.random() * 2 + 1,
      duration: Math.random() * 10 + 8,
      delay: Math.random() * 6,
      drift: (Math.random() - 0.5) * 30,
    })),
    []
  );
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <div key={p.id} className="particle" style={{
          left: p.left, bottom: "-5px", width: p.size, height: p.size,
          "--duration": `${p.duration}s`, "--delay": `${p.delay}s`, "--drift": `${p.drift}px`,
        } as React.CSSProperties} />
      ))}
    </div>
  );
}

interface MetodoConfig {
  titulo?: string;
  pilares?: { titulo: string; descricao: string; cor: string; imagem?: string }[];
}

export function SlideMetodo({ config, accentColor }: { config?: MetodoConfig; accentColor?: string }) {
  const displayPillars = config?.pilares?.length ? config.pilares.map((p) => ({
    icon: MessageCircle,
    title: p.titulo,
    desc: p.descricao,
    color: p.cor,
    image: p.imagem,
  })) : pillars;

  const titleText = config?.titulo || "O Método Five";

  const [active, setActive] = useState(0);
  const activePillar = displayPillars[active];

  return (
    <div className="relative flex h-full flex-col items-center justify-center px-6 overflow-hidden">
      {/* Diagonal lines */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.04]" style={{
        backgroundImage: "repeating-linear-gradient(135deg, transparent, transparent 40px, hsla(270, 50%, 70%, 1) 40px, hsla(270, 50%, 70%, 1) 41px)",
      }} />
      <FloatingParticles />

      <motion.h2
        className="relative z-10 mb-4 text-3xl font-bold sm:text-4xl gradient-text-animated"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        {titleText}
      </motion.h2>
      <motion.p
        className="relative z-10 mb-6 max-w-lg text-center text-slate-400"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2 }}
      >
        Clique nos pilares para descobrir cada um.
      </motion.p>

      <motion.div
        className="relative z-10 w-full max-w-4xl flex flex-col items-center gap-8"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        {/* Active card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            className="relative w-full max-w-lg rounded-2xl liquid-glass-strong p-8 text-center"
            initial={{ opacity: 0, scale: 0.9, rotateY: -10 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            exit={{ opacity: 0, scale: 0.9, rotateY: 10 }}
            transition={{ duration: 0.5 }}
            style={{ perspective: "1000px" }}
          >
            <div className="modern-card-border" />
            {(activePillar as any).image ? (
              <img
                src={(activePillar as any).image}
                alt={activePillar.title}
                className="mx-auto mb-5 h-20 w-20 rounded-2xl object-cover"
              />
            ) : (
              <div
                className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl"
                style={{ background: activePillar.color.replace("0.8", "0.15") }}
              >
                <activePillar.icon className="h-10 w-10" style={{ color: activePillar.color }} />
              </div>
            )}
            <h3 className="text-2xl font-bold text-white mb-3">{activePillar.title}</h3>
            <p className="text-sm leading-relaxed text-slate-300 max-w-md mx-auto">{activePillar.desc}</p>

            {/* Decorative progress bar */}
            <motion.div className="mt-6 h-1 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ background: activePillar.color }}
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 3.5, ease: "linear" }}
                key={active}
              />
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Thumbnails */}
        <div className="flex gap-3 sm:gap-4">
          {displayPillars.map((p, i) => {
            const isActive = i === active;
            return (
              <motion.button
                key={i}
                onClick={() => setActive(i)}
                className={`relative flex flex-col items-center gap-2 rounded-xl p-3 sm:p-4 transition-all duration-300 ${
                  isActive ? "liquid-glass-strong" : "liquid-glass hover:bg-white/10"
                }`}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.95 }}
                animate={isActive ? {
                  boxShadow: `0 0 20px ${p.color.replace("0.8", "0.3")}`,
                } : {
                  boxShadow: "0 0 0px transparent",
                }}
              >
                {isActive && <div className="modern-card-border" />}
                <span className="text-xs font-bold text-slate-500 gradient-text-animated">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {(p as any).image ? (
                  <img src={(p as any).image} alt={p.title} className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{ background: p.color.replace("0.8", isActive ? "0.2" : "0.1") }}
                >
                  <p.icon className="h-5 w-5" style={{ color: p.color }} />
                </div>
                )}
                <span className={`text-xs font-medium ${isActive ? "text-white" : "text-slate-500"} hidden sm:block max-w-[80px] text-center`}>
                  {p.title.split(" ")[0]}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
