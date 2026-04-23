import { motion, useInView } from "framer-motion";
import { useRef, useState, useMemo } from "react";
import { Palette, Brain, UsersRound } from "lucide-react";

const items = [
  {
    num: "01",
    title: "Aulas práticas",
    desc: "Cooking class, simulações de situações do cotidiano e vivências reais. Aprender inglês na Five é uma experiência imersiva.",
    icon: Palette,
    color: "hsla(270, 70%, 60%, 0.8)",
  },
  {
    num: "02",
    title: "Acompanhamento pedagógico",
    desc: "Muito mais que aulas: um acompanhamento pedagógico estratégico para acelerar o aprendizado e garantir resultados de verdade.",
    icon: Brain,
    color: "hsla(200, 80%, 55%, 0.8)",
  },
  {
    num: "03",
    title: "Turmas homogêneas",
    desc: "Turmas homogêneas organizadas por nível, garantindo um aprendizado mais eficiente e equilibrado para cada aluno.",
    icon: UsersRound,
    color: "hsla(160, 60%, 50%, 0.8)",
  },
];

function FloatingParticles() {
  const particles = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({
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

interface DiferenciaisConfig {
  titulo?: string;
  items?: { titulo: string; descricao: string; cor: string }[];
}

export function SlideDiferenciais({ config, accentColor }: { config?: DiferenciaisConfig; accentColor?: string }) {
  const displayItems = config?.items?.length ? config.items.map((item, i) => ({
    num: String(i + 1).padStart(2, "0"),
    title: item.titulo,
    desc: item.descricao,
    icon: items[i]?.icon || Palette,
    color: item.cor,
  })) : items;

  const titleText = config?.titulo || "Diferenciais";

  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.3 });
  const [activeCard, setActiveCard] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const scrollLeft = el.scrollLeft;
    const cardWidth = el.scrollWidth / displayItems.length;
    setActiveCard(Math.round(scrollLeft / cardWidth));
  };

  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center px-4 sm:px-6 overflow-hidden">
      <FloatingParticles />

      {/* Dynamic background orb */}
      <motion.div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 400,
          height: 400,
          filter: "blur(80px)",
        }}
        animate={{
          background: displayItems[activeCard]?.color?.replace("0.8", "0.12") || "transparent",
          x: activeCard === 0 ? -100 : activeCard === 2 ? 100 : 0,
        }}
        transition={{ duration: 0.8 }}
      />

      <motion.h2
        className="relative z-10 mb-3 text-3xl font-bold sm:text-4xl gradient-text-animated"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        {titleText}
      </motion.h2>
      <motion.p
        className="relative z-10 mb-5 max-w-lg text-center text-slate-400 text-sm"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2 }}
      >
        Por que a Five é a melhor escolha para você.
      </motion.p>

      {/* Horizontal scroll cards */}
      <motion.div
        ref={scrollRef}
        className="relative z-10 flex gap-4 w-full max-w-4xl overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide"
        onScroll={handleScroll}
        initial={{ opacity: 0, y: 40 }}
        animate={isInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6, delay: 0.3 }}
        style={{ scrollbarWidth: "none" }}
      >
        {displayItems.map((item, i) => (
          <motion.div
            key={item.num}
            className="relative flex-shrink-0 w-[82%] sm:w-[75%] snap-center rounded-2xl p-6 sm:p-8 flex flex-col overflow-hidden"
            style={{
              background: "hsla(260, 30%, 12%, 0.5)",
              border: "1px solid hsla(270, 40%, 40%, 0.2)",
              perspective: "800px",
            }}
            initial={{ opacity: 0, rotateX: -8 }}
            animate={isInView ? { opacity: 1, rotateX: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 + i * 0.15 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <div className="modern-card-border" />

            <div className="flex items-start gap-4 mb-5">
              <span className="text-5xl sm:text-6xl font-black leading-none select-none gradient-text-animated">
                {item.num}
              </span>
              <div
                className="mt-1 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: item.color.replace("0.8", "0.15") }}
              >
                <item.icon className="h-6 w-6 sm:h-7 sm:w-7" style={{ color: item.color }} />
              </div>
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">{item.title}</h3>
            <p className="text-sm leading-relaxed text-slate-300 flex-1">{item.desc}</p>

            {/* Glow border left */}
            <motion.div
              className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl"
              style={{
                background: `linear-gradient(180deg, ${item.color}, transparent)`,
                transformOrigin: "top",
              }}
              initial={{ scaleY: 0 }}
              animate={isInView ? { scaleY: 1 } : { scaleY: 0 }}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.15 }}
            />
          </motion.div>
        ))}
      </motion.div>

      {/* Progress dots */}
      <div className="relative z-10 flex gap-2 mt-4">
        {displayItems.map((_, i) => (
          <motion.div
            key={i}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === activeCard ? "w-8 bg-purple-400" : "w-2 bg-white/20"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
