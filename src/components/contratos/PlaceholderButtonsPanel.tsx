import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { User, DollarSign, GraduationCap, Building2, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlaceholderButtonsPanelProps {
  onInsert: (placeholder: string) => void;
}

const CATEGORIES = [
  {
    label: 'Dados do Aluno',
    icon: User,
    items: [
      { label: 'Nome do Aluno', key: '{{nome_aluno}}' },
      { label: 'CPF', key: '{{cpf_aluno}}' },
      { label: 'RG', key: '{{rg_aluno}}' },
      { label: 'Data de Nascimento', key: '{{data_nascimento}}' },
      { label: 'Endereço', key: '{{endereco_aluno}}' },
      { label: 'Nacionalidade', key: '{{nacionalidade_aluno}}' },
      { label: 'Estado Civil', key: '{{estado_civil_aluno}}' },
      { label: 'Profissão', key: '{{profissao_aluno}}' },
      { label: 'Nome do Responsável', key: '{{responsavel_nome}}' },
      { label: 'CPF do Responsável', key: '{{responsavel_cpf}}' },
    ],
  },
  {
    label: 'Financeiro',
    icon: DollarSign,
    items: [
      { label: 'Mensalidade', key: '{{valor_mensalidade}}' },
      { label: 'Mensalidade Original', key: '{{valor_mensalidade_original}}' },
      { label: '% Desconto', key: '{{percentual_desconto}}' },
      { label: 'Material Didático', key: '{{valor_material}}' },
      { label: 'Parcelas Material', key: '{{parcelas_material}}' },
      { label: 'Valor Parcela Material', key: '{{valor_parcela_material}}' },
      { label: 'Taxa de Matrícula', key: '{{taxa_matricula}}' },
      { label: 'Nº Parcelas', key: '{{parcelas}}' },
      { label: 'Qtd. Meses', key: '{{quantidade_meses}}' },
      { label: 'Dia Vencimento', key: '{{dia_vencimento}}' },
      { label: '1ª Mensalidade', key: '{{data_primeira_mensalidade}}' },
    ],
  },
  {
    label: 'Curso / Escola',
    icon: GraduationCap,
    items: [
      { label: 'Nome da Escola', key: '{{escola_nome}}' },
      { label: 'Curso', key: '{{curso_nome}}' },
      { label: 'Turma', key: '{{turma}}' },
      { label: 'Plano', key: '{{plano}}' },
      { label: 'Data Início', key: '{{data_inicio}}' },
      { label: 'Data Término', key: '{{data_fim}}' },
      { label: 'Cidade da Escola', key: '{{cidade_escola}}' },
    ],
  },
  {
    label: 'Empresa',
    icon: Building2,
    items: [
      { label: 'Razão Social', key: '{{razao_social}}' },
      { label: 'CNPJ', key: '{{cnpj}}' },
      { label: 'Endereço da Escola', key: '{{endereco_escola}}' },
      { label: 'Sócio(s) — Nome', key: '{{socio_nome}}' },
      { label: 'Sócio(s) — CPF', key: '{{socio_cpf}}' },
      { label: 'Sócio(s) — RG', key: '{{socio_rg}}' },
      { label: 'Sócio 1 — Nome', key: '{{socio_1_nome}}' },
      { label: 'Sócio 1 — CPF', key: '{{socio_1_cpf}}' },
      { label: 'Sócio 1 — RG', key: '{{socio_1_rg}}' },
      { label: 'Sócio 2 — Nome', key: '{{socio_2_nome}}' },
      { label: 'Sócio 2 — CPF', key: '{{socio_2_cpf}}' },
      { label: 'Sócio 2 — RG', key: '{{socio_2_rg}}' },
      { label: 'Cidade da Franquia', key: '{{cidade_franquia}}' },
    ],
  },
];

export function PlaceholderButtonsPanel({ onInsert }: PlaceholderButtonsPanelProps) {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(
    Object.fromEntries(CATEGORIES.map(c => [c.label, true]))
  );

  const toggleCategory = (label: string) => {
    setExpandedCategories(prev => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          🏷️ Campos Automáticos
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Posicione o cursor no texto e clique no campo desejado. Ele será preenchido automaticamente com os dados do aluno na geração do contrato.
        </p>
      </div>

      <TooltipProvider delayDuration={300}>
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isExpanded = expandedCategories[cat.label];
          return (
            <div key={cat.label}>
              <button
                type="button"
                onClick={() => toggleCategory(cat.label)}
                className="flex items-center gap-2 w-full text-left text-xs font-medium text-muted-foreground hover:text-foreground transition-colors py-1"
              >
                <Icon className="h-3.5 w-3.5" />
                {cat.label}
                {isExpanded ? <ChevronUp className="h-3 w-3 ml-auto" /> : <ChevronDown className="h-3 w-3 ml-auto" />}
              </button>
              {isExpanded && (
                <div className="flex flex-wrap gap-1.5 mt-1 mb-2">
                  {cat.items.map((item) => (
                    <Tooltip key={item.key}>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs px-2.5 gap-1 hover:bg-primary/10 hover:border-primary/30 transition-colors"
                          onClick={() => onInsert(item.key)}
                        >
                          {item.label}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-xs">
                        <code className="bg-muted px-1 py-0.5 rounded text-[10px]">{item.key}</code>
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </TooltipProvider>
    </div>
  );
}
