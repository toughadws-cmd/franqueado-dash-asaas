import { School, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface Escola {
  id: string;
  nome: string;
}

interface EscolaSelectorCTAProps {
  escolas: Escola[];
  selectedId: string; // 'all' or escola.id
  onSelect: (id: string) => void;
  className?: string;
  allowAll?: boolean;
}

export function EscolaSelectorCTA({ escolas, selectedId, onSelect, className, allowAll = true }: EscolaSelectorCTAProps) {
  if (escolas.length <= 1) return null;

  return (
    <motion.div
      className={cn("flex flex-wrap gap-2", className)}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {allowAll && (
        <button
          onClick={() => onSelect('all')}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 backdrop-blur-md border",
            selectedId === 'all'
              ? "bg-primary/20 border-primary/40 text-primary shadow-lg shadow-primary/10"
              : "bg-card/60 border-border/40 text-muted-foreground hover:bg-card/80 hover:border-border/60"
          )}
        >
          <Building2 className="h-4 w-4" />
          Todas
        </button>
      )}
      {escolas.map((escola) => (
        <button
          key={escola.id}
          onClick={() => onSelect(escola.id)}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 backdrop-blur-md border",
            selectedId === escola.id
              ? "bg-primary/20 border-primary/40 text-primary shadow-lg shadow-primary/10"
              : "bg-card/60 border-border/40 text-muted-foreground hover:bg-card/80 hover:border-border/60"
          )}
        >
          <School className="h-4 w-4" />
          {escola.nome}
        </button>
      ))}
    </motion.div>
  );
}
