import { Card, CardContent } from "@/components/ui/card";
import { FileText, Newspaper, Quote, ListOrdered, Images, Megaphone } from "lucide-react";

export interface BlogTemplate {
  id: string;
  nome: string;
  descricao: string;
  icon: React.ReactNode;
  titulo: string;
  subtitulo: string;
  imagemUrl: string;
  conteudo: string;
}

const PLACEHOLDER_IMG = "https://placehold.co/800x400/e2e8f0/64748b?text=Clique+para+trocar";
const PLACEHOLDER_IMG2 = "https://placehold.co/800x300/dbeafe/3b82f6?text=Imagem+2";
const PLACEHOLDER_IMG3 = "https://placehold.co/800x300/d1fae5/10b981?text=Imagem+3";

export const BLOG_TEMPLATES: BlogTemplate[] = [
  {
    id: "classica",
    nome: "Notícia Clássica",
    descricao: "Imagem de capa + título grande + texto corrido",
    icon: <Newspaper className="h-6 w-6" />,
    titulo: "Título da sua matéria aqui",
    subtitulo: "Uma breve descrição que resume o conteúdo da matéria",
    imagemUrl: PLACEHOLDER_IMG,
    conteudo: `<h2>Introdução</h2>
<p>Escreva aqui a introdução da sua matéria. Conte ao leitor o que ele vai encontrar neste artigo e por que é relevante.</p>
<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>
<h2>Desenvolvimento</h2>
<p>Aprofunde o tema principal aqui. Traga dados, exemplos práticos e informações relevantes para o público.</p>
<p>Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>
<h2>Conclusão</h2>
<p>Finalize com uma reflexão, chamada para ação ou próximos passos.</p>`,
  },
  {
    id: "citacao",
    nome: "Destaque com Citação",
    descricao: "Imagem + bloco de citação destacado + texto",
    icon: <Quote className="h-6 w-6" />,
    titulo: "Reflexão sobre o tema",
    subtitulo: "Um olhar diferente sobre o assunto",
    imagemUrl: PLACEHOLDER_IMG,
    conteudo: `<p>Abra a matéria com um parágrafo de contexto que prepare o leitor para a citação em destaque.</p>
<blockquote><p>"Insira aqui uma citação marcante que resuma a essência da matéria. Pode ser de um líder, especialista ou do próprio autor."</p></blockquote>
<p>Agora desenvolva a ideia apresentada na citação. Explique o contexto, traga exemplos e conecte com a realidade do leitor.</p>
<h2>Por que isso importa?</h2>
<p>Explique a relevância do tema para o dia a dia da equipe e como podem aplicar esse conhecimento.</p>
<blockquote><p>"Uma segunda citação pode reforçar o argumento e trazer uma perspectiva complementar."</p></blockquote>
<p>Encerre com um convite à reflexão ou ação prática.</p>`,
  },
  {
    id: "passo-a-passo",
    nome: "Passo a Passo",
    descricao: "Imagem de capa + lista numerada com subtítulos",
    icon: <ListOrdered className="h-6 w-6" />,
    titulo: "Como fazer: Guia completo",
    subtitulo: "Siga estes passos para alcançar o resultado",
    imagemUrl: PLACEHOLDER_IMG,
    conteudo: `<p>Neste guia, vamos mostrar o passo a passo completo para você dominar o assunto. Siga cada etapa com atenção.</p>
<h2>Passo 1 — Preparação</h2>
<p>Descreva o primeiro passo. O que o leitor precisa ter em mãos ou saber antes de começar?</p>
<h2>Passo 2 — Execução</h2>
<p>Detalhe a etapa principal do processo. Seja claro e objetivo, usando exemplos quando possível.</p>
<h2>Passo 3 — Verificação</h2>
<p>Como o leitor pode verificar se fez tudo corretamente? Quais indicadores de sucesso observar?</p>
<h2>Passo 4 — Ajustes finais</h2>
<p>Dicas para otimizar o resultado e evitar erros comuns.</p>
<h2>Passo 5 — Resultado esperado</h2>
<p>O que o leitor deve esperar ao final do processo? Mostre o resultado ideal.</p>`,
  },
  {
    id: "galeria",
    nome: "Galeria com Texto",
    descricao: "Texto intercalado com imagens inline",
    icon: <Images className="h-6 w-6" />,
    titulo: "Título da matéria visual",
    subtitulo: "Uma matéria rica em imagens e conteúdo",
    imagemUrl: PLACEHOLDER_IMG,
    conteudo: `<p>Comece com uma introdução que prepare o leitor para o conteúdo visual que vem a seguir.</p>
<h2>Primeira seção</h2>
<p>Descreva o contexto da primeira imagem e o que ela representa.</p>
<img src="${PLACEHOLDER_IMG2}" alt="Clique para trocar" />
<p>Continue o texto explicando os detalhes mostrados na imagem acima.</p>
<h2>Segunda seção</h2>
<p>Traga mais contexto e informações relevantes antes da próxima imagem.</p>
<img src="${PLACEHOLDER_IMG3}" alt="Clique para trocar" />
<p>Finalize conectando as imagens ao tema principal da matéria.</p>`,
  },
  {
    id: "comunicado",
    nome: "Comunicado Oficial",
    descricao: "Texto formal com cabeçalho destacado, sem imagem de capa",
    icon: <Megaphone className="h-6 w-6" />,
    titulo: "Comunicado Importante",
    subtitulo: "Informações oficiais sobre o assunto",
    imagemUrl: "",
    conteudo: `<h2 style="text-align: center">📢 COMUNICADO OFICIAL</h2>
<p style="text-align: center"><strong>Assunto: [Descreva o assunto principal]</strong></p>
<p>Prezados colaboradores,</p>
<p>Informamos que [descreva a informação principal do comunicado]. Esta decisão foi tomada visando [objetivo/motivo].</p>
<h2>Detalhes</h2>
<ul>
<li><strong>O quê:</strong> Descreva o que está mudando ou sendo comunicado</li>
<li><strong>Quando:</strong> Data de início ou prazo</li>
<li><strong>Quem é afetado:</strong> Equipes ou departamentos envolvidos</li>
<li><strong>O que fazer:</strong> Ações esperadas dos colaboradores</li>
</ul>
<h2>Próximos passos</h2>
<p>Descreva os próximos passos e como os colaboradores devem proceder.</p>
<p>Em caso de dúvidas, procure [responsável/canal de comunicação].</p>
<p><strong>Atenciosamente,<br/>Equipe [Departamento]</strong></p>`,
  },
];

interface Props {
  onSelect: (template: BlogTemplate | null) => void;
}

export function BlogTemplateSelector({ onSelect }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Escolha um modelo</h2>
        <p className="text-sm text-muted-foreground">Selecione um template para começar ou crie do zero.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Em branco */}
        <Card
          className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all border-dashed"
          onClick={() => onSelect(null)}
        >
          <CardContent className="flex flex-col items-center justify-center gap-3 py-8">
            <FileText className="h-10 w-10 text-muted-foreground" />
            <div className="text-center">
              <p className="font-semibold text-foreground">Em branco</p>
              <p className="text-xs text-muted-foreground">Começar do zero</p>
            </div>
          </CardContent>
        </Card>

        {BLOG_TEMPLATES.map((t) => (
          <Card
            key={t.id}
            className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
            onClick={() => onSelect(t)}
          >
            <CardContent className="flex flex-col items-center justify-center gap-3 py-8">
              <div className="text-primary">{t.icon}</div>
              <div className="text-center">
                <p className="font-semibold text-foreground">{t.nome}</p>
                <p className="text-xs text-muted-foreground">{t.descricao}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
