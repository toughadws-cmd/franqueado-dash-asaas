import { motion, useInView } from "framer-motion";
import { useState, useEffect, useRef, useMemo } from "react";
import { Sprout, MessageCircle, Mic, BookOpen, GraduationCap } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

const milestones = [
  { month: 0, label: "Início da jornada", desc: "Seu primeiro contato com o inglês de verdade.", icon: Sprout },
  { month: 6, label: "Formando frases", desc: "Você já constrói frases e se comunica em situações simples.", icon: MessageCircle },
  { month: 12, label: "Conversando", desc: "Conversas fluem com naturalidade no dia a dia.", icon: Mic },
  { month: 18, label: "Lendo, escrevendo e falando", desc: "Domínio completo das 4 habilidades do idioma.", icon: BookOpen },
  { month: 24, label: "Fluente", desc: "Inglês fluente para vida pessoal e profissional.", icon: GraduationCap },

];

function FloatingParticles() {
  const particles = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      size: Math.random() * 2 + 1,
      duration: Math.random() * 10 + 8,
      delay: Math.random() * 6,
      drift: (Math.random() - 0.5) * 40,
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

interface JornadaConfig {
  titulo?: string;
  milestones?: { mes: string; label: string; descricao: string }[];
}

export function SlideJornada({ config, accentColor }: { config?: JornadaConfig; accentColor?: string }) {
  const displayMilestones = config?.milestones?.length ? config.milestones.map((m, i) => ({
    month: i * 6,
    label: m.label,
    desc: m.descricao,
    icon: milestones[i]?.icon || Sprout,
  })) : milestones;

  const titleText = config?.titulo || "Sua Jornada";

  const [selected, setSelected] = useState(0);
  const [manualOverride, setManualOverride] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: false, amount: 0.4 });
  const isMobile = useIsMobile();
  const progress = (selected / (displayMilestones.length - 1)) * 100;

  useEffect(() => {
    if (!isInView || manualOverride) return;
    setSelected(0);
    const interval = setInterval(() => {
      setSelected((prev) => {
        if (prev >= displayMilestones.length - 1) return prev;
        return prev + 1;
      });
    }, 2200);
    return () => clearInterval(interval);
  }, [isInView, manualOverride, displayMilestones.length]);

  const handleClick = (idx: number) => {
    setManualOverride(true);
    setSelected(idx);
  };

  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center px-4 sm:px-6 overflow-hidden">
      {/* Grid background */}
      <div className="absolute inset-0 pointer-events-none" style={{
        backgroundImage: "linear-gradient(hsla(270, 50%, 60%, 0.06) 1px, transparent 1px), linear-gradient(90deg, hsla(270, 50%, 60%, 0.06) 1px, transparent 1px)",
        backgroundSize: "60px 60px",
      }} />
      <FloatingParticles />

      <motion.h2
        className="relative z-10 mb-2 text-2xl sm:text-3xl md:text-4xl font-bold gradient-text-animated"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        {titleText}
      </motion.h2>
      <motion.p
        className="relative z-10 mb-4 sm:mb-6 max-w-lg text-center text-slate-400 text-sm sm:text-base"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2 }}
      >
        Veja como será seu progresso ao longo do tempo.
      </motion.p>

      {/* Timeline */}
      <motion.div
        className="relative z-10 w-full max-w-2xl"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.3 }}
      >
        {/* Central/Left line */}
        <div
          className={`absolute top-0 bottom-0 w-[2px] bg-white/10 rounded-full ${
            isMobile ? "left-5" : "left-1/2 -translate-x-1/2"
          }`}
        >
          <motion.div
            className="absolute top-0 left-0 w-full rounded-full electric-bar"
            animate={{ height: `${progress}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>

        <div className={`flex flex-col ${isMobile ? "gap-4" : "gap-6"}`}>
          {displayMilestones.map((m, i) => {
            const isActive = i === selected;
            const isPast = i <= selected;
            const isLeft = !isMobile && i % 2 === 0;

            return (
              <motion.div
                key={i}
                className={`relative flex items-center cursor-pointer ${
                  isMobile
                    ? "flex-row pl-0"
                    : isLeft
                    ? "flex-row"
                    : "flex-row-reverse"
                }`}
                onClick={() => handleClick(i)}
                initial={{ opacity: 0, x: isMobile ? 20 : isLeft ? -30 : 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
              >
                {/* Card - Desktop left side or spacer */}
                {!isMobile && (
                  <div className={`w-[calc(50%-24px)] ${isLeft ? "text-right pr-4" : "text-left pl-4"}`}>
                    {isLeft ? (
                      <MilestoneCard m={m} isActive={isActive} isPast={isPast} isMobile={false} />
                    ) : null}
                  </div>
                )}

                {/* Center/Left dot */}
                <div className={`relative z-10 flex-shrink-0 flex items-center justify-center ${
                  isMobile ? "w-10 h-10" : "w-12 h-12"
                }`}>
                  <motion.div
                    className={`flex items-center justify-center rounded-full border-2 transition-all duration-300 ${
                      isMobile ? "w-8 h-8 text-sm" : "w-10 h-10 text-lg"
                    } ${
                      isActive
                        ? "border-purple-400 bg-purple-500/30"
                        : isPast
                        ? "border-purple-400/40 bg-purple-500/15"
                        : "border-white/15 bg-white/5"
                    }`}
                    animate={isActive ? {
                      boxShadow: [
                        "0 0 0px hsla(270, 80%, 60%, 0)",
                        "0 0 20px hsla(270, 80%, 60%, 0.5)",
                        "0 0 0px hsla(270, 80%, 60%, 0)",
                      ],
                    } : {}}
                    transition={isActive ? { duration: 1.5, repeat: Infinity } : {}}
                  >
                    <m.icon className={`${isMobile ? "h-4 w-4" : "h-5 w-5"} ${isActive ? "text-purple-300" : isPast ? "text-purple-400/60" : "text-slate-500"}`} />
                  </motion.div>
                </div>

                {/* Card - Mobile (always right) or Desktop right side */}
                {isMobile ? (
                  <div className="flex-1 pl-3">
                    <MilestoneCard m={m} isActive={isActive} isPast={isPast} isMobile={true} />
                  </div>
                ) : (
                  <div className={`w-[calc(50%-24px)] ${isLeft ? "" : "text-left pl-4"}`}>
                    {!isLeft ? (
                      <MilestoneCard m={m} isActive={isActive} isPast={isPast} isMobile={false} />
                    ) : null}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

function MilestoneCard({
  m,
  isActive,
  isPast,
  isMobile,
}: {
  m: typeof milestones[0];
  isActive: boolean;
  isPast: boolean;
  isMobile: boolean;
}) {
  return (
    <motion.div
      className={`relative rounded-xl transition-all duration-300 ${
        isMobile ? "p-3" : "p-4"
      } ${
        isActive ? "liquid-glass-strong" : isPast ? "liquid-glass" : "bg-white/5"
      }`}
      animate={isActive ? { scale: 1.02 } : { scale: 1 }}
      whileHover={{ scale: 1.03 }}
    >
      {isActive && <div className="modern-card-border" />}
      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] sm:text-xs font-bold mb-1.5 sm:mb-2 ${
        isActive ? "bg-purple-500/30 text-purple-300" : "bg-white/10 text-slate-500"
      }`}>
        {m.month === 0 ? "Início" : `${m.month} meses`}
      </span>
      <h4 className={`text-xs sm:text-sm font-bold ${isActive ? "text-white" : "text-slate-400"}`}>
        {m.label}
      </h4>
      {isActive && (
        <motion.p
          className="text-[10px] sm:text-xs text-slate-300 mt-1"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.3 }}
        >
          {m.desc}
        </motion.p>
      )}
    </motion.div>
  );
}
