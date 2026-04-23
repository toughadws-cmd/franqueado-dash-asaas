import { motion, useInView, useMotionValue, useTransform, animate, AnimatePresence } from "framer-motion";
import { useRef, useState, useEffect, useMemo } from "react";
import { Camera, X } from "lucide-react";

const photos = [
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/4FEBF923-223D-480F-8316-DC87A2B78735-2-2-scaled.jpg", alt: "Alunos Five" },
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/LOGO-VETORIZADA-FIVE-12.png", alt: "Five Idiomas" },
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/LOGO-VETORIZADA-FIVE-13.png", alt: "Método Five" },
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/SESSAO-FIVE-003-2-scaled.jpg", alt: "Sessão Five" },
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/IMG_1188.jpg", alt: "Aula Five" },
  { src: "https://sejafive.com.br/wp-content/uploads/2026/03/IMG_1182.jpg", alt: "Vivência Five" },
];

function CountUpStat() {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });
  const motionVal = useMotionValue(0);
  const rounded = useTransform(motionVal, (v) => Math.round(v));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (isInView) {
      animate(motionVal, 500, { duration: 2, ease: [0.22, 1, 0.36, 1] });
    }
  }, [isInView, motionVal]);

  useEffect(() => {
    const unsubscribe = rounded.on("change", (v) => setDisplay(v));
    return unsubscribe;
  }, [rounded]);

  return (
    <motion.span
      ref={ref}
      className="gradient-text-animated text-xl sm:text-2xl font-black"
      initial={{ opacity: 0 }}
      animate={isInView ? { opacity: 1 } : {}}
    >
      +{display.toLocaleString("pt-BR")}
    </motion.span>
  );
}

function InfiniteMarquee({ onPhotoClick, size = "sm" }: { onPhotoClick: (idx: number) => void; size?: "sm" | "lg" }) {
  const duplicated = [...photos, ...photos, ...photos];
  const cardW = size === "lg" ? "w-[280px] sm:w-[320px] h-[200px] sm:h-[220px]" : "w-[200px] h-[140px]";

  return (
    <div className="relative z-10 w-full overflow-hidden py-2">
      <div className="flex animate-marquee-scroll gap-4" style={{ width: "max-content" }}>
        {duplicated.map((photo, i) => (
          <div
            key={i}
            className={`relative flex-shrink-0 ${cardW} rounded-xl overflow-hidden cursor-pointer group`}
            style={{ border: "1px solid hsla(270, 40%, 40%, 0.25)" }}
            onClick={() => onPhotoClick(i % photos.length)}
          >
            <img
              src={photo.src}
              alt={photo.alt}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-3">
              <p className="text-xs font-medium text-white/90">{photo.alt}</p>
            </div>
            <div className="modern-card-border" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Lightbox({ photo, onClose }: { photo: typeof photos[0]; onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <motion.div
        className="relative z-10 max-w-3xl max-h-[80vh] mx-4"
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.8 }}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photo.src}
          alt={photo.alt}
          className="rounded-2xl object-cover w-full h-auto max-h-[75vh]"
        />
        <p className="text-center text-white mt-3 text-sm">{photo.alt}</p>
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </motion.div>
    </motion.div>
  );
}

export function SlideAlunos() {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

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
    <div className="relative flex h-full flex-col items-center justify-center px-4 sm:px-6 overflow-hidden">
      {/* Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((p) => (
          <div key={p.id} className="particle" style={{
            left: p.left, bottom: "-5px", width: p.size, height: p.size,
            "--duration": `${p.duration}s`, "--delay": `${p.delay}s`, "--drift": `${p.drift}px`,
          } as React.CSSProperties} />
        ))}
      </div>

      <motion.h2
        className="relative z-10 mb-2 sm:mb-3 text-2xl sm:text-3xl md:text-4xl font-bold gradient-text-animated"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        Nossos Alunos
      </motion.h2>
      <motion.p
        className="relative z-10 mb-3 max-w-lg text-center text-slate-400 text-sm sm:text-base"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2 }}
      >
        Conheça um pouco do dia a dia na Five.
      </motion.p>

      {/* Counter */}
      <motion.div
        className="relative z-10 flex items-center gap-2 mb-4 rounded-full liquid-glass px-4 sm:px-5 py-2"
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.3 }}
      >
        <Camera className="h-4 w-4 text-purple-400" />
        <CountUpStat />
        <span className="text-xs sm:text-sm text-slate-400">momentos registrados</span>
      </motion.div>

      {/* Infinite marquee for both mobile and desktop */}
      <InfiniteMarquee onPhotoClick={(idx) => setLightboxIdx(idx)} size="lg" />

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && (
          <Lightbox photo={photos[lightboxIdx]} onClose={() => setLightboxIdx(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
