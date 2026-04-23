import { motion } from "framer-motion";

interface SlideNavDotsProps {
  total: number;
  current: number;
  onDotClick: (index: number) => void;
  labels?: string[];
}

const defaultLabels = ["Início", "Sobre", "Método", "Diferenciais", "Alunos", "Proposta", "Consultor"];

export function SlideNavDots({ total, current, onDotClick, labels }: SlideNavDotsProps) {
  const dotLabels = labels || defaultLabels;

  return (
    <nav className="fixed right-4 top-1/2 z-50 flex -translate-y-1/2 flex-col items-center gap-3 md:right-6">
      {Array.from({ length: total }).map((_, i) => (
        <button
          key={i}
          onClick={() => onDotClick(i)}
          className="group relative flex items-center"
          aria-label={`Ir para ${dotLabels[i] || `slide ${i + 1}`}`}
        >
          <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-md bg-[hsl(260_40%_15%)] px-2 py-1 text-xs text-slate-200 opacity-0 transition-opacity group-hover:opacity-100">
            {dotLabels[i]}
          </span>
          <motion.div
            className="rounded-full border border-purple-400/40"
            animate={{
              width: current === i ? 12 : 8,
              height: current === i ? 12 : 8,
              backgroundColor: current === i ? "hsl(270, 80%, 65%)" : "hsla(270, 80%, 65%, 0.2)",
            }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          />
        </button>
      ))}
    </nav>
  );
}
