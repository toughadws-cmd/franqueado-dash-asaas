import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SlideHero } from "@/components/proposta/SlideHero";
import { SlideSobre } from "@/components/proposta/SlideSobre";
import { SlideJornada } from "@/components/proposta/SlideJornada";
import { SlideMetodo } from "@/components/proposta/SlideMetodo";
import { SlideDiferenciais } from "@/components/proposta/SlideDiferenciais";
import { SlideAlunos } from "@/components/proposta/SlideAlunos";
import { SlideProposta } from "@/components/proposta/SlideProposta";
import { SlideConsultor } from "@/components/proposta/SlideConsultor";
import type { CursoLayoutConfig } from "@/hooks/useCursoLayouts";

interface PropostaData {
  id: string;
  nome_cliente: string | null;
  valor_mensalidade: number;
  valor_material: number;
  taxa_matricula: number;
  valor_mensalidade_original: number;
  valor_material_original: number;
  taxa_matricula_original: number;
  observacoes: string | null;
  consultor_id: string;
  visualizada: boolean | null;
  escola_id: string | null;
  curso: string | null;
}

interface ConsultorData {
  nome: string;
  avatar_url: string | null;
}

const sections = [
  { label: "Início", short: "01" },
  { label: "Sobre", short: "02" },
  { label: "Jornada", short: "03" },
  { label: "Método", short: "04" },
  { label: "Diferenciais", short: "05" },
  { label: "Alunos", short: "06" },
  { label: "Proposta", short: "07" },
  { label: "Consultor", short: "08" },
];

export default function PropostaPublica() {
  const { token } = useParams<{ token: string }>();
  const [proposta, setProposta] = useState<PropostaData | null>(null);
  const [consultor, setConsultor] = useState<ConsultorData | null>(null);
  const [consultorTelefone, setConsultorTelefone] = useState<string | null>(null);
  const [cursoConfig, setCursoConfig] = useState<CursoLayoutConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchProposta = async () => {
      if (!token) { setNotFound(true); setLoading(false); return; }
      
      // Use RPC to fetch proposta by token (no auth required, no PII leak)
      const { data: rpcData, error } = await supabase.rpc('get_proposta_by_token', { p_token: token });
      const data = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      if (error || !data) { setNotFound(true); setLoading(false); return; }
      setProposta(data as unknown as PropostaData);
      if (!data.visualizada) {
        await supabase.rpc('mark_proposta_viewed', { p_token: token });
      }
      // Fetch curso config
      const cursoVal = data.curso;
      if (cursoVal) {
        const { data: layoutData } = await supabase
          .from("curso_layouts").select("config").eq("curso", cursoVal).maybeSingle();
        if (layoutData?.config) {
          setCursoConfig(layoutData.config as unknown as CursoLayoutConfig);
        }
      }
      const { data: profile } = await supabase
        .from("profiles").select("nome, avatar_url").eq("user_id", data.consultor_id).maybeSingle();
      if (profile) setConsultor(profile);
      if (data.escola_id) {
        const { data: escola } = await supabase
          .from("escolas").select("telefone").eq("id", data.escola_id).maybeSingle();
        if (escola?.telefone) setConsultorTelefone(escola.telefone);
      }
      setLoading(false);
    };
    fetchProposta();
  }, [token]);

  // Update document title client-side (OG tags are handled by edge function for crawlers)
  useEffect(() => {
    if (!proposta) return;

    const title = proposta.nome_cliente
      ? `Investimento Educacional Five – ${proposta.nome_cliente} – Bolsa de Estudo`
      : "Investimento Educacional Five – Bolsa de Estudo";

    document.title = title;

    return () => {
      document.title = "Matricloud - Gestão de Matrículas";
    };
  }, [proposta]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const progress = scrollTop / (scrollHeight - clientHeight);
      setScrollProgress(Math.min(progress * 100, 100));
      const sectionIndex = Math.round(scrollTop / clientHeight);
      setActiveSection(Math.min(sectionIndex, sections.length - 1));
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [loading]);

  const scrollToSlide = useCallback((index: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: index * el.clientHeight, behavior: "smooth" });
  }, []);

  const accentColor = cursoConfig?.tema?.cor_accent || undefined;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#161128]">
        <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#161128] text-white">
        <h1 className="text-2xl font-bold">Proposta não encontrada</h1>
        <p className="mt-2 text-slate-400">Este link pode ter expirado ou ser inválido.</p>
      </div>
    );
  }

  return (
    <>
      {/* Scroll progress bar */}
      <div className="scroll-progress-bar" style={{ width: `${scrollProgress}%`, background: accentColor }} />

      {/* Side navigation */}
      <div className="fixed right-4 top-1/2 -translate-y-1/2 z-50 hidden sm:flex flex-col items-end gap-3">
        {sections.map((s, i) => (
          <button
            key={i}
            onClick={() => scrollToSlide(i)}
            className="group flex items-center gap-2"
          >
            <AnimatePresence>
              {i === activeSection && (
                <motion.span
                  className="text-xs font-medium"
                  style={{ color: accentColor || "#c084fc" }}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                >
                  {s.label}
                </motion.span>
              )}
            </AnimatePresence>
            <div
              className="transition-all duration-300 rounded-full"
              style={{
                width: i === activeSection ? 12 : 8,
                height: i === activeSection ? 12 : 8,
                background: i === activeSection
                  ? accentColor || "#c084fc"
                  : i < activeSection
                  ? (accentColor || "#a855f7") + "80"
                  : "rgba(255,255,255,0.2)",
                boxShadow: i === activeSection ? `0 0 8px ${accentColor || "#a855f7"}66` : "none",
              }}
            />
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="h-screen overflow-y-scroll bg-gradient-to-br from-[#161128] via-[#1a1535] to-[#0f0d1a]"
        style={{ scrollSnapType: "y mandatory" }}
      >
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideHero
            nomeCliente={proposta?.nome_cliente ?? null}
            onScrollNext={() => scrollToSlide(1)}
            config={cursoConfig?.hero}
          />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideSobre config={cursoConfig?.sobre} accentColor={accentColor} />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideJornada config={cursoConfig?.jornada} accentColor={accentColor} />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideMetodo config={cursoConfig?.metodo} accentColor={accentColor} />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideDiferenciais config={cursoConfig?.diferenciais} accentColor={accentColor} />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideAlunos />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideProposta
            mensalidade={proposta?.valor_mensalidade ?? 0}
            material={proposta?.valor_material ?? 0}
            taxa={proposta?.taxa_matricula ?? 0}
            mensalidadeOriginal={proposta?.valor_mensalidade_original ?? 0}
            materialOriginal={proposta?.valor_material_original ?? 0}
            taxaOriginal={proposta?.taxa_matricula_original ?? 0}
            observacoes={proposta?.observacoes ?? null}
          />
        </section>
        <section className="h-screen" style={{ scrollSnapAlign: "start" }}>
          <SlideConsultor
            nome={consultor?.nome ?? "Consultor Five"}
            avatarUrl={consultor?.avatar_url ?? null}
            telefone={consultorTelefone}
          />
        </section>
      </div>
    </>
  );
}
