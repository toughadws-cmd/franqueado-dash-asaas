import { motion, AnimatePresence, useInView, useMotionValue, useTransform, animate } from "framer-motion";
import { useState, useEffect, useRef, useMemo } from "react";
import { Users, MapPin, Star, ChevronDown, Award, Heart, Zap } from "lucide-react";

const cards = [
  {
    image: "https://sejafive.com.br/wp-content/uploads/2026/03/LOGO-VETORIZADA-FIVE-10.png",
    title: "Revolução no ensino",
    desc: "Transformar vidas através do ensino de inglês com excelência e acolhimento.",
    badge: "Nosso propósito",
    icon: Heart,
  },
  {
    image: "https://sejafive.com.br/wp-content/uploads/2026/03/LOGO-VETORIZADA-FIVE-7.png",
    title: "Inglês na prática",
    desc: "Aulas dinâmicas e práticas, inglês ou espanhol como você nunca viu.",
    badge: "Imersão",
    icon: Zap,
  },
  {
    image: "https://sejafive.com.br/wp-content/uploads/2026/03/08-20-FIVE-001-2-scaled.jpg",
    title: "Método próprio",
    desc: "Metodologia desenvolvida e premiada em todo o Brasil.",
    badge: "Premiada",
    icon: Award,
  },
];

const stats = [
  { value: 5000, suffix: "+", label: "Alunos formados", icon: Users },
  { value: 60, suffix: "+", label: "Unidades no Brasil", icon: MapPin },
  { value: 98, suffix: "%", label: "De satisfação", icon: Star },
];

function CountUpStat({ value, suffix, delay = 0 }: { value: number; suffix: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });
  const motionVal = useMotionValue(0);
  const rounded = useTransform(motionVal, (v) => Math.round(v).toLocaleString("pt-BR"));
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    const unsub = rounded.on("change", setDisplay);
    return unsub;
  }, [rounded]);

  useEffect(() => {
    if (!isInView) return;
    const timer = setTimeout(() => {
      animate(motionVal, value, { duration: 2, ease: [0.22, 1, 0.36, 1] });
    }, delay);
    return () => clearTimeout(timer);
  }, [isInView, value, motionVal, delay]);

  return <span ref={ref}>{display}{suffix}</span>;
}

function FloatingParticles() {
  const particles = useMemo(() =>
    Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      size: Math.random() * 3 + 1,
      duration: Math.random() * 8 + 10,
      delay: Math.random() * 6,
      opacity: Math.random() * 0.4 + 0.1,
    })), []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: p.left,
            bottom: -10,
            width: p.size,
            height: p.size,
            background: `hsla(270, 80%, 70%, ${p.opacity})`,
          }}
          animate={{ y: [0, -800], opacity: [0, p.opacity, 0] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: "linear" }}
        />
      ))}
    </div>
  );
}

function BackgroundOrbs() {
  const orbs = useMemo(() => [
    { id: 0, x: "10%", y: "20%", size: 200, blur: 90, color: "hsla(270, 60%, 40%, 0.25)", duration: 18, delay: 0, dx: 30, dy: -25 },
    { id: 1, x: "70%", y: "15%", size: 160, blur: 80, color: "hsla(220, 60%, 45%, 0.2)", duration: 22, delay: 2, dx: -20, dy: 35 },
    { id: 2, x: "40%", y: "60%", size: 240, blur: 110, color: "hsla(260, 50%, 35%, 0.3)", duration: 25, delay: 4, dx: 25, dy: -20 },
    { id: 3, x: "80%", y: "70%", size: 180, blur: 95, color: "hsla(290, 50%, 30%, 0.2)", duration: 20, delay: 1, dx: -35, dy: 20 },
  ], []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {orbs.map((orb) => (
        <motion.div
          key={orb.id}
          className="absolute rounded-full"
          style={{
            left: orb.x, top: orb.y,
            width: orb.size, height: orb.size,
            background: orb.color,
            filter: `blur(${orb.blur}px)`,
          }}
          animate={{
            x: [0, orb.dx, -orb.dx * 0.5, 0],
            y: [0, orb.dy, -orb.dy * 0.5, 0],
            opacity: [0.6, 1, 0.7, 0.6],
            scale: [1, 1.08, 0.95, 1],
          }}
          transition={{ duration: orb.duration, delay: orb.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

interface SobreConfig {
  titulo?: string;
  descricao?: string;
  cards?: { titulo: string; descricao: string; imagem: string }[];
  stats?: { valor: number; sufixo: string; label: string }[];
}

export function SlideSobre({ config, accentColor }: { config?: SobreConfig; accentColor?: string }) {
  const displayCards = config?.cards?.length ? config.cards.map((c, i) => ({
    image: c.imagem || cards[i]?.image || "",
    title: c.titulo,
    desc: c.descricao,
    badge: cards[i]?.badge || "",
    icon: cards[i]?.icon || Heart,
  })) : cards;

  const displayStats = config?.stats?.length ? config.stats.map((s, i) => ({
    value: s.valor,
    suffix: s.sufixo,
    label: s.label,
    icon: stats[i]?.icon || Star,
  })) : stats;

  const titleText = config?.titulo || "Sobre a Five";
  const descText = config?.descricao || "Nascemos para mudar a forma como o Brasil aprende inglês.";

  const [active, setActive] = useState(0);
  const [manualOverride, setManualOverride] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: false, amount: 0.3 });

  useEffect(() => {
    if (!isInView || manualOverride) return;
    setActive(0);
    const timers = displayCards.slice(1).map((_, i) =>
      setTimeout(() => setActive(i + 1), (i + 1) * 2500)
    );
    return () => timers.forEach(clearTimeout);
  }, [isInView, manualOverride, displayCards.length]);

  const handleClick = (idx: number) => {
    setManualOverride(true);
    setActive(idx);
  };

  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center px-4 sm:px-6 overflow-hidden">
      {/* Grid background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(hsla(270, 40%, 60%, 0.06) 1px, transparent 1px),
            linear-gradient(90deg, hsla(270, 40%, 60%, 0.06) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />

      <BackgroundOrbs />
      <FloatingParticles />

      {/* Header */}
      <motion.div
        className="relative z-10 text-center mb-4"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7 }}
      >
        <h2 className="text-4xl sm:text-5xl font-bold gradient-text-animated mb-3">
          {titleText}
        </h2>
        <p className="text-slate-400 max-w-md mx-auto text-sm sm:text-base">
          {descText}
        </p>
      </motion.div>

      {/* Expanding Cards */}
      <motion.div
        className="expanding-options relative z-10 mb-6"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, delay: 0.2 }}
      >
        {displayCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`expanding-option ${idx === active ? "active" : ""}`}
              style={{ "--optionBg": `url(${card.image})` } as React.CSSProperties}
              onClick={() => handleClick(idx)}
            >
              <div className="expanding-option-shadow" />
              <div className="expanding-option-animated-border" />

              <AnimatePresence>
                {idx === active && (
                  <>
                    {/* Badge */}
                    <motion.div
                      className="absolute top-3 left-3 z-20 flex items-center gap-1.5 rounded-full px-3 py-1"
                      style={{
                        background: "hsla(270, 60%, 50%, 0.3)",
                        backdropFilter: "blur(12px)",
                        border: "1px solid hsla(270, 60%, 60%, 0.25)",
                      }}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.3, delay: 0.2 }}
                    >
                      <Icon size={12} className="text-purple-300" />
                      <span className="text-[10px] font-semibold text-purple-200 uppercase tracking-wider">
                        {card.badge}
                      </span>
                    </motion.div>

                    {/* Label */}
                    <motion.div
                      className="expanding-option-label"
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 15 }}
                      transition={{ duration: 0.4, delay: 0.15 }}
                    >
                      <div className="expanding-option-title text-lg sm:text-xl">{card.title}</div>
                      <div className="expanding-option-desc text-sm sm:text-base leading-relaxed">{card.desc}</div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </motion.div>

      {/* Stats Row */}
      <motion.div
        className="relative z-10 grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-xl mb-4"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, delay: 0.4 }}
      >
        {displayStats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={idx}
              className="liquid-glass rounded-xl p-3 sm:p-4 text-center group cursor-default"
              whileHover={{ scale: 1.05, y: -4 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <Icon size={16} className="mx-auto mb-2 text-purple-400 opacity-60 group-hover:opacity-100 transition-opacity" />
              <div className="text-2xl sm:text-3xl font-bold text-white mb-1">
                <CountUpStat value={stat.value} suffix={stat.suffix} delay={idx * 150} />
              </div>
              <div className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wider font-medium">
                {stat.label}
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* CTA */}
      <motion.button
        className="relative z-10 group px-8 py-3 rounded-full font-semibold text-white text-sm overflow-hidden"
        style={{
          background: "hsla(270, 50%, 30%, 0.4)",
          backdropFilter: "blur(12px)",
          border: "1px solid hsla(270, 60%, 60%, 0.2)",
        }}
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.6 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          const el = ref.current?.closest("[style*='scroll-snap']") || ref.current?.closest(".h-screen")?.parentElement;
          if (el) {
            const next = (el as HTMLElement).clientHeight * 2;
            el.scrollTo({ top: next, behavior: "smooth" });
          }
        }}
      >
        <span className="modern-card-border" />
        <span className="relative z-10 flex items-center gap-2">
          Conheça a Five
          <ChevronDown size={16} className="animate-bounce" />
        </span>
      </motion.button>
    </div>
  );
}
