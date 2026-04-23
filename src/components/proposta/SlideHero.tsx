import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import fiveLogo from "@/assets/five_logo_transparent.png";

interface HeroConfig {
  titulo?: string;
  subtitulo?: string;
  cor_primaria?: string;
}

interface SlideHeroProps {
  nomeCliente: string | null;
  onScrollNext: () => void;
  config?: HeroConfig;
}

const phrases = [
  "É tempo de falar inglês.",
  "Seu futuro começa agora.",
  "A Five é o caminho.",
];

function FloatingParticles() {
  const particles = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        id: i,
        left: `${Math.random() * 100}%`,
        size: Math.random() * 3 + 1,
        duration: Math.random() * 10 + 8,
        delay: Math.random() * 8,
        drift: (Math.random() - 0.5) * 60,
      })),
    []
  );

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <div
          key={p.id}
          className="particle"
          style={{
            left: p.left,
            bottom: "-10px",
            width: p.size,
            height: p.size,
            "--duration": `${p.duration}s`,
            "--delay": `${p.delay}s`,
            "--drift": `${p.drift}px`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

function InteractiveOrb() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const orbX = useSpring(mouseX, { stiffness: 30, damping: 25 });
  const orbY = useSpring(mouseY, { stiffness: 30, damping: 25 });

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      mouseX.set((e.clientX - window.innerWidth / 2) * 0.15);
      mouseY.set((e.clientY - window.innerHeight / 2) * 0.15);
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, [mouseX, mouseY]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 500,
          height: 500,
          left: "50%",
          top: "50%",
          marginLeft: -250,
          marginTop: -250,
          x: orbX,
          y: orbY,
          background: "radial-gradient(circle, hsla(270, 70%, 50%, 0.2), hsla(200, 80%, 50%, 0.1), transparent 70%)",
          filter: "blur(60px)",
        }}
      />
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 350,
          height: 350,
          right: "10%",
          bottom: "10%",
          background: "radial-gradient(circle, hsla(320, 60%, 40%, 0.15), transparent 70%)",
          filter: "blur(70px)",
        }}
        animate={{ scale: [1, 1.1, 0.95, 1], opacity: [0.4, 0.7, 0.4] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

function MorphingText({ phrases: textPhrases }: { phrases: string[] }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % textPhrases.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [textPhrases.length]);

  return (
    <div className="relative h-[1.3em]">
      <AnimatePresence mode="wait">
        <motion.h1
          key={current}
          className="absolute inset-0 text-3xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl max-w-4xl gradient-text-animated"
          initial={{ opacity: 0, filter: "blur(12px)", y: 20 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          exit={{ opacity: 0, filter: "blur(12px)", y: -20 }}
          transition={{ duration: 0.6 }}
        >
          {textPhrases[current]}
        </motion.h1>
      </AnimatePresence>
    </div>
  );
}

function WordReveal({ text, delay = 0 }: { text: string; delay?: number }) {
  const words = text.split(" ");
  return (
    <motion.p
      className="relative mt-4 max-w-xl text-base text-slate-300 sm:text-lg flex flex-wrap justify-center gap-x-2 shimmer-text"
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: delay } } }}
    >
      {words.map((word, i) => (
        <motion.span
          key={i}
          variants={{
            hidden: { opacity: 0, y: 15, filter: "blur(4px)" },
            visible: { opacity: 1, y: 0, filter: "blur(0px)" },
          }}
          transition={{ duration: 0.4 }}
        >
          {word}
        </motion.span>
      ))}
    </motion.p>
  );
}

function MagneticButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 200, damping: 15 });
  const springY = useSpring(y, { stiffness: 200, damping: 15 });

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = e.clientX - (rect.left + rect.width / 2);
    const cy = e.clientY - (rect.top + rect.height / 2);
    x.set(cx * 0.25);
    y.set(cy * 0.25);
  }, [x, y]);

  const handleMouseLeave = useCallback(() => {
    x.set(0);
    y.set(0);
  }, [x, y]);

  return (
    <motion.button
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className="relative mt-8 flex flex-col items-center gap-1 group"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 2 }}
    >
      <span className="relative rounded-full px-10 py-4 text-sm font-semibold text-white overflow-hidden liquid-glass transition-all hover:scale-105">
        <span className="modern-card-border" />
        {children}
      </span>
      <motion.div
        className="mt-2 text-purple-400"
        animate={{ y: [0, 6, 0] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
      >
        <ChevronDown className="h-6 w-6" />
      </motion.div>
    </motion.button>
  );
}

export function SlideHero({ nomeCliente, onScrollNext, config }: SlideHeroProps) {
  const heroTitle = config?.titulo || undefined;
  const heroSubtitle = config?.subtitulo || undefined;
  const usedPhrases = heroTitle ? [heroTitle] : phrases;
  const subtitleText = heroSubtitle
    ? heroSubtitle
    : nomeCliente
    ? `A Five preparou uma proposta exclusiva para você!`
    : "A Five preparou uma proposta exclusiva para você!";

  return (
    <div className="relative flex h-full flex-col items-center justify-center px-4 sm:px-6 text-center overflow-hidden">
      {/* Scan lines */}
      <div className="scan-lines" />

      <InteractiveOrb />
      <FloatingParticles />

      {/* Logo */}
      <motion.img
        src={fiveLogo}
        alt="Five Idiomas"
        className="relative mb-6 h-24 w-auto sm:h-32"
        style={{ filter: "drop-shadow(0 0 30px hsla(270, 80%, 70%, 0.4))" }}
        initial={{ opacity: 0, y: -20, scale: 0.8 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />

      {/* Client name greeting */}
      {nomeCliente && (
        <motion.p
          className="relative text-xl sm:text-2xl text-slate-400 mb-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
        >
          Olá, <span className="font-bold text-white shimmer-text">{nomeCliente}</span>
        </motion.p>
      )}

      {/* Morphing headline */}
      <MorphingText phrases={usedPhrases} />

      {/* Word-by-word subtitle */}
      <WordReveal text={subtitleText} delay={1.5} />

      {/* Magnetic CTA */}
      <MagneticButton onClick={onScrollNext}>
        Conheça a proposta
      </MagneticButton>
    </div>
  );
}
