import { motion } from "framer-motion";
import { MessageCircle, Star, BadgeCheck, Users, Quote } from "lucide-react";
import { useMemo } from "react";

interface SlideConsultorProps {
  nome: string;
  avatarUrl: string | null;
  telefone?: string | null;
}

const testimonialNames = [
  "Lucas Mendes",
  "Barbara Silva",
  "Rafael Costa",
  "Camila Oliveira",
  "Pedro Almeida",
  "Juliana Santos",
];

function RisingParticles() {
  const particles = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      size: Math.random() * 2.5 + 1,
      duration: Math.random() * 8 + 10,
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
          background: "hsla(270, 80%, 70%, 0.4)",
          "--duration": `${p.duration}s`, "--delay": `${p.delay}s`, "--drift": `${p.drift}px`,
        } as React.CSSProperties} />
      ))}
    </div>
  );
}

function MeshGradient() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 500, height: 500, left: "20%", top: "-10%",
          background: "radial-gradient(circle, hsla(270, 70%, 40%, 0.2), transparent 70%)",
          filter: "blur(80px)",
        }}
        animate={{ x: [0, 40, -20, 0], y: [0, 20, -15, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 400, height: 400, right: "10%", bottom: "10%",
          background: "radial-gradient(circle, hsla(200, 80%, 45%, 0.15), transparent 70%)",
          filter: "blur(70px)",
        }}
        animate={{ x: [0, -30, 15, 0], y: [0, -20, 30, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 4 }}
      />
    </div>
  );
}

const trustBadges = [
  { icon: BadgeCheck, label: "Certificado" },
  { icon: Users, label: "+100 alunos matriculados" },
  { icon: Star, label: "5 estrelas" },
];

export function SlideConsultor({ nome, avatarUrl, telefone }: SlideConsultorProps) {
  const whatsappUrl = telefone
    ? `https://wa.me/55${telefone.replace(/\D/g, "")}?text=${encodeURIComponent(
        `Olá ${nome}, vim pela proposta da Five e gostaria de mais informações!`
      )}`
    : null;

  const randomName = useMemo(
    () => testimonialNames[Math.floor(Math.random() * testimonialNames.length)],
    []
  );

  return (
    <div className="relative flex h-full flex-col items-center justify-center px-6 text-center overflow-hidden">
      <MeshGradient />
      <RisingParticles />

      {/* Profile card */}
      <motion.div
        className="relative z-10 rounded-2xl p-8 sm:p-10 max-w-md w-full flex flex-col items-center overflow-hidden"
        style={{ background: "hsla(260, 30%, 12%, 0.5)", border: "1px solid hsla(270, 40%, 40%, 0.2)" }}
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        <div className="modern-card-border" />

        <motion.p
          className="text-xs text-slate-500 mb-4 uppercase tracking-wider"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
        >
          Proposta preparada por
        </motion.p>

        {avatarUrl && (
          <motion.div
            className="mb-4 glow-ring"
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <img
              src={avatarUrl}
              alt={nome}
              className="h-28 w-28 rounded-full object-cover border-2 border-transparent"
            />
          </motion.div>
        )}

        <motion.p
          className="text-3xl font-bold shimmer-text"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
        >
          {nome}
        </motion.p>

        <motion.div
          className="mt-2 flex items-center gap-1 text-xs text-purple-400"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
        >
          <BadgeCheck className="h-4 w-4" />
          <span className="font-semibold">Consultor Certificado Five</span>
        </motion.div>

        {/* Trust badges */}
        <motion.div
          className="mt-5 flex flex-wrap justify-center gap-2"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
        >
          {trustBadges.map((badge, i) => (
            <motion.div
              key={i}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 liquid-glass text-xs font-medium text-slate-300"
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 + i * 0.1 }}
            >
              <badge.icon className="h-3.5 w-3.5 text-emerald-400" />
              {badge.label}
            </motion.div>
          ))}
        </motion.div>

        {/* Testimonial */}
        <motion.div
          className="mt-6 relative px-6 py-4 rounded-xl bg-white/5"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.6 }}
        >
          <Quote className="absolute top-2 left-2 h-4 w-4 text-purple-500/40" />
          <p className="text-sm text-slate-400 italic">
            "Melhor decisão que tomei! Em 6 meses já estava conversando em inglês."
          </p>
          <p className="mt-2 text-xs text-slate-500">— {randomName}</p>
        </motion.div>

        {/* WhatsApp CTA */}
        {whatsappUrl && (
          <motion.a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-10 py-4 text-sm font-semibold text-white shadow-lg shadow-emerald-600/30 transition-all hover:bg-emerald-500 hover:scale-105 cta-whatsapp-pulse"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.7 }}
          >
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <MessageCircle className="h-5 w-5" />
            </motion.div>
            Falar no WhatsApp
          </motion.a>
        )}
      </motion.div>

      <motion.p
        className="relative z-10 mt-8 text-xs text-slate-600"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.9 }}
      >
        Five Idiomas - Todos os direitos reservados
      </motion.p>
    </div>
  );
}
