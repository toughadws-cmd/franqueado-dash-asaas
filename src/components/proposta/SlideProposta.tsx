import { motion, useInView } from "framer-motion";
import { Tag, Sparkles } from "lucide-react";
import { CountUpNumber } from "./CountUpNumber";
import { useRef, useState, useEffect } from "react";


interface SlidePropostaProps {
  mensalidade: number;
  material: number;
  taxa: number;
  mensalidadeOriginal?: number;
  materialOriginal?: number;
  taxaOriginal?: number;
  observacoes: string | null;
}

function PriceCard({
  label,
  finalVal,
  original,
  delay,
}: {
  label: string;
  finalVal: number;
  original: number;
  delay: number;
}) {
  const hasDiscount = original > 0 && original > finalVal;
  const pct = hasDiscount ? Math.round(((original - finalVal) / original) * 100) : 0;

  return (
    <motion.div
      className="relative flex flex-col items-center rounded-2xl p-5 sm:p-6 backdrop-blur-md overflow-hidden"
      style={{
        background: hasDiscount
          ? "linear-gradient(160deg, hsla(160, 30%, 12%, 0.7), hsla(260, 25%, 10%, 0.8))"
          : "linear-gradient(160deg, hsla(260, 25%, 14%, 0.7), hsla(260, 25%, 10%, 0.8))",
        border: hasDiscount
          ? "1px solid hsla(160, 50%, 40%, 0.35)"
          : "1px solid hsla(260, 30%, 35%, 0.25)",
        boxShadow: hasDiscount
          ? "0 0 30px hsla(160, 50%, 30%, 0.15), 0 8px 32px hsla(260, 40%, 5%, 0.3)"
          : "0 8px 32px hsla(260, 40%, 5%, 0.3)",
      }}
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ delay, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Label */}
      <span className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-slate-400 mb-4">
        {label}
      </span>

      {/* Original price struck */}
      {hasDiscount && (
        <motion.span
          className="text-sm sm:text-base font-medium line-through text-slate-500 mb-1"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: delay + 0.3 }}
        >
          {original.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
        </motion.span>
      )}

      {/* Final value — big */}
      <CountUpNumber
        value={finalVal}
        className="text-2xl sm:text-3xl font-extrabold text-white"
      />

      {/* Discount badge */}
      {hasDiscount && (
        <motion.div
          className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1"
          style={{
            background: "hsla(160, 60%, 25%, 0.4)",
            border: "1px solid hsla(160, 60%, 40%, 0.3)",
          }}
          initial={{ opacity: 0, scale: 0.7 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: delay + 0.5, type: "spring", stiffness: 300 }}
        >
          <Tag className="h-3 w-3 text-emerald-400" />
          <span className="text-xs sm:text-sm font-bold text-emerald-300">-{pct}%</span>
        </motion.div>
      )}

      {/* Glow pulse for discount cards */}
      {hasDiscount && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none animate-pulse"
          style={{
            boxShadow: "inset 0 0 40px hsla(160, 50%, 30%, 0.08)",
          }}
        />
      )}
    </motion.div>
  );
}

function CountdownTimer() {
  const [timeLeft, setTimeLeft] = useState({ h: 47, m: 59, s: 59 });

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        let { h, m, s } = prev;
        s -= 1;
        if (s < 0) { s = 59; m -= 1; }
        if (m < 0) { m = 59; h -= 1; }
        if (h < 0) return { h: 0, m: 0, s: 0 };
        return { h, m, s };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <motion.div
      className="flex items-center gap-1.5 text-xs text-slate-400"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5 }}
    >
      <span className="text-slate-500">Proposta válida por</span>
      <span className="countdown-digit">{pad(timeLeft.h)}</span>
      <span>:</span>
      <span className="countdown-digit">{pad(timeLeft.m)}</span>
      <span>:</span>
      <span className="countdown-digit">{pad(timeLeft.s)}</span>
    </motion.div>
  );
}

export function SlideProposta({
  mensalidade, material, taxa,
  mensalidadeOriginal = 0, materialOriginal = 0, taxaOriginal = 0,
  observacoes,
}: SlidePropostaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.3 });

  const hasAnyDiscount = (mensalidadeOriginal > mensalidade) || (materialOriginal > material) || (taxaOriginal > taxa);

  const totalEconomia =
    Math.max(0, mensalidadeOriginal - mensalidade) +
    Math.max(0, materialOriginal - material) +
    Math.max(0, taxaOriginal - taxa);

  return (
    <div ref={ref} className="flex h-full flex-col items-center justify-center px-4 sm:px-6">
      {/* Header */}
      <motion.h2
        className="mb-2 text-2xl sm:text-3xl md:text-4xl font-bold gradient-text-animated"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        Investimento
      </motion.h2>
      <motion.p
        className="mb-2 text-sm sm:text-base text-slate-400 text-center"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2 }}
      >
        {hasAnyDiscount ? "Condições especiais preparadas para você" : "Valores exclusivos preparados para você"}
      </motion.p>

      <CountdownTimer />


      {/* Price Cards Grid */}
      <div className="w-full max-w-2xl mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <PriceCard label="Mensalidade" finalVal={mensalidade} original={mensalidadeOriginal} delay={0.4} />
        <PriceCard label="Material" finalVal={material} original={materialOriginal} delay={0.6} />
        <PriceCard label="Taxa de Matrícula" finalVal={taxa} original={taxaOriginal} delay={0.8} />
      </div>

      {/* Total Savings */}
      {hasAnyDiscount && totalEconomia > 0 && (
        <motion.div
          className="mt-4 w-full max-w-2xl rounded-2xl p-4 sm:p-5 text-center backdrop-blur-md"
          style={{
            background: "linear-gradient(135deg, hsla(160, 40%, 15%, 0.6), hsla(160, 30%, 10%, 0.7))",
            border: "1px solid hsla(160, 50%, 35%, 0.3)",
            boxShadow: "0 0 40px hsla(160, 50%, 25%, 0.12)",
          }}
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 1.1, duration: 0.6, type: "spring", stiffness: 200 }}
        >
          <span className="text-sm sm:text-base font-bold text-white/90 tracking-wide">
            Modalidade: Aluno Bolsista
          </span>
        </motion.div>
      )}

      {/* Observations */}
      {observacoes && (
        <motion.p
          className="mt-4 max-w-lg text-xs sm:text-sm text-slate-400 text-center"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 1.4 }}
        >
          {observacoes}
        </motion.p>
      )}
    </div>
  );
}
