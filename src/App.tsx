import React, { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { ImpersonationProvider } from "@/contexts/ImpersonationContext";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { ProfilePhotoGate } from "@/components/auth/ProfilePhotoGate";
import { SistemaFiveLayout } from "@/components/layout/SistemaFiveLayout";
import { FranchisingLayout } from "@/components/layout/FranchisingLayout";
import { TreinamentoNotification } from "@/components/franchising/TreinamentoNotification";
import { PushPermissionPrompt } from "@/components/pwa/PushPermissionPrompt";
import { FeatureAnnouncementPopup } from "@/components/FeatureAnnouncementPopup";
import { ProfissionalizanteAnnouncementPopup } from "@/components/ProfissionalizanteAnnouncementPopup";

import { PaymentOverduePopup } from "@/components/PaymentOverduePopup";
import { Loader2 } from "lucide-react";

// Lazy-loaded pages
const Auth = React.lazy(() => import("./pages/Auth"));
const Hub = React.lazy(() => import("./pages/Hub"));
const Dashboard = React.lazy(() => import("./pages/Dashboard"));
const Matriculas = React.lazy(() => import("./pages/Matriculas"));
const Escolas = React.lazy(() => import("./pages/Escolas"));
const Usuarios = React.lazy(() => import("./pages/Usuarios"));
const Relatorios = React.lazy(() => import("./pages/Relatorios"));
const Metas = React.lazy(() => import("./pages/Metas"));
const Livros = React.lazy(() => import("./pages/Livros"));
const CRM = React.lazy(() => import("./pages/CRM"));
const Ranking = React.lazy(() => import("./pages/Ranking"));
const Sons = React.lazy(() => import("./pages/Sons"));
const Logs = React.lazy(() => import("./pages/Logs"));
const Agendamentos = React.lazy(() => import("./pages/Agendamentos"));
const TimesComerciais = React.lazy(() => import("./pages/TimesComerciais"));
const Consultores = React.lazy(() => import("./pages/Consultores"));
const AcessosColaboradores = React.lazy(() => import("./pages/AcessosColaboradores"));
const Franchising = React.lazy(() => import("./pages/Franchising"));
const ProgramaPontos = React.lazy(() => import("./pages/ProgramaPontos"));
const LojaAdmin = React.lazy(() => import("./pages/LojaAdmin"));
const LojaPedidos = React.lazy(() => import("./pages/LojaPedidos"));
const PedidosAdmin = React.lazy(() => import("./pages/PedidosAdmin"));
const Comissoes = React.lazy(() => import("./pages/Comissoes"));
const Apresentacao = React.lazy(() => import("./pages/Apresentacao"));
const PropostaPublica = React.lazy(() => import("./pages/PropostaPublica"));
const EditorCursos = React.lazy(() => import("./pages/EditorCursos"));
const FranchisingNpsAlunos = React.lazy(() => import("./pages/FranchisingNpsAlunos"));
const NpsVoto = React.lazy(() => import("./pages/NpsVoto"));
const NpsPesquisaVoto = React.lazy(() => import("./pages/NpsPesquisaVoto"));
const NpsAlunoVoto = React.lazy(() => import("./pages/NpsAlunoVoto"));
const NpsAdmin = React.lazy(() => import("./pages/NpsAdmin"));
const Configuracoes = React.lazy(() => import("./pages/Configuracoes"));
const EstruturaPedagogica = React.lazy(() => import("./pages/EstruturaPedagogica"));
const NotificacoesAdmin = React.lazy(() => import("./pages/NotificacoesAdmin"));
const FiveCardAdmin = React.lazy(() => import("./pages/FiveCardAdmin"));
const DiagnosticoFive = React.lazy(() => import("./pages/DiagnosticoFive"));
const RankingFranqueados = React.lazy(() => import("./pages/RankingFranqueados"));
const AreaFranqueado = React.lazy(() => import("./pages/AreaFranqueado"));
const AsaasConta = React.lazy(() => import("./pages/AsaasConta"));
const NotFound = React.lazy(() => import("./pages/NotFound"));

// Franchising sub-pages
const RankingEscolas = React.lazy(() => import("./pages/franchising/RankingEscolas"));
const PedidosLivros = React.lazy(() => import("./pages/franchising/PedidosLivros"));
const DemandasSistema = React.lazy(() => import("./pages/franchising/DemandasSistema"));
const PremiosBrindes = React.lazy(() => import("./pages/franchising/PremiosBrindes"));
const Tutoriais = React.lazy(() => import("./pages/franchising/Tutoriais"));
const EstoqueFranchising = React.lazy(() => import("./pages/franchising/EstoqueFranchising"));
const RelatorioMatriculas = React.lazy(() => import("./pages/franchising/RelatorioMatriculas"));

// Pedagogico sub-pages
const DashboardPedagogico = React.lazy(() => import("./pages/pedagogico/DashboardPedagogico"));
const TurmasPed = React.lazy(() => import("./pages/pedagogico/Turmas"));
const ReposicoesPed = React.lazy(() => import("./pages/pedagogico/Reposicoes"));
const ProfessoresPed = React.lazy(() => import("./pages/pedagogico/Professores"));
const AnalisesPed = React.lazy(() => import("./pages/pedagogico/AnalisesPedagogicas"));
const ProvasPed = React.lazy(() => import("./pages/pedagogico/Provas"));
const RelatorioUltraBoost = React.lazy(() => import("./pages/pedagogico/RelatorioUltraBoost"));
const RankingProfessores = React.lazy(() => import("./pages/pedagogico/RankingProfessores"));
const FeedbacksAlunos = React.lazy(() => import("./pages/pedagogico/FeedbacksAlunos"));
const RelatoriosPed = React.lazy(() => import("./pages/pedagogico/Relatorios"));
const Chamados = React.lazy(() => import("./pages/Chamados"));

// Administrativo sub-pages
const MinhaEscola = React.lazy(() => import("./pages/administrativo/MinhaEscola"));
const FinanceiroPage = React.lazy(() => import("./pages/administrativo/Financeiro"));
const PlanosPrecos = React.lazy(() => import("./pages/administrativo/PlanosPrecos"));
const ContratosPage = React.lazy(() => import("./pages/administrativo/Contratos"));
const AlunosAdmin = React.lazy(() => import("./pages/administrativo/Alunos"));
const RetencaoPage = React.lazy(() => import("./pages/administrativo/Retencao"));
const ProfissionalizantePage = React.lazy(() => import("./pages/administrativo/Profissionalizante"));
const TrocaLivros = React.lazy(() => import("./pages/administrativo/TrocaLivros"));
const EstoquePage = React.lazy(() => import("./pages/administrativo/Estoque"));

// Profissionalizante module sub-pages
const ProfDashboard = React.lazy(() => import("./pages/profissionalizante/Dashboard"));
const ProfCursos = React.lazy(() => import("./pages/profissionalizante/Cursos"));
const ProfAlunosPage = React.lazy(() => import("./pages/profissionalizante/Alunos"));
const ProfTurmas = React.lazy(() => import("./pages/profissionalizante/Turmas"));
const ProfFinanceiro = React.lazy(() => import("./pages/profissionalizante/Financeiro"));
const ProfRelatorios = React.lazy(() => import("./pages/profissionalizante/Relatorios"));

// Sistema Five sub-pages
const SistemaFiveDashboard = React.lazy(() => import("./pages/sistema-five/SistemaFiveDashboard"));
const SistemaFiveEmpresas = React.lazy(() => import("./pages/sistema-five/SistemaFiveEmpresas"));
const SistemaFiveClientes = React.lazy(() => import("./pages/sistema-five/SistemaFiveClientes"));
const SistemaFiveFornecedores = React.lazy(() => import("./pages/sistema-five/SistemaFiveFornecedores"));
const SistemaFiveProdutos = React.lazy(() => import("./pages/sistema-five/SistemaFiveProdutos"));
const SistemaFiveFinanceiro = React.lazy(() => import("./pages/sistema-five/SistemaFiveFinanceiro"));
const SistemaFiveContas = React.lazy(() => import("./pages/sistema-five/SistemaFiveContas"));
const SistemaFiveRelatorios = React.lazy(() => import("./pages/sistema-five/SistemaFiveRelatorios"));

// Marketing sub-pages
const MarketingBiblioteca = React.lazy(() => import("./pages/marketing/MarketingBiblioteca"));
const MarketingTemplateForm = React.lazy(() => import("./pages/marketing/MarketingTemplateForm"));
const MarketingEditor = React.lazy(() => import("./pages/marketing/MarketingEditor"));
const MarketingProjetos = React.lazy(() => import("./pages/marketing/MarketingProjetos"));
const MarketingCategorias = React.lazy(() => import("./pages/marketing/MarketingCategorias"));

// Blog sub-pages
const BlogFeed = React.lazy(() => import("./pages/blog/BlogFeed"));
const BlogMateria = React.lazy(() => import("./pages/blog/BlogMateria"));
const BlogAdmin = React.lazy(() => import("./pages/blog/BlogAdmin"));
const BlogEditor = React.lazy(() => import("./pages/blog/BlogEditor"));

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ImpersonationProvider>
          <AuthProvider>
            <ImpersonationBanner />
            <ProfilePhotoGate />
            <TreinamentoNotification />
            <PushPermissionPrompt />
            <FeatureAnnouncementPopup />
            <ProfissionalizanteAnnouncementPopup />
            <PaymentOverduePopup />
            <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Hub />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/franchising" element={<FranchisingLayout><Franchising /></FranchisingLayout>} />
              <Route path="/franchising/nps-alunos" element={<FranchisingLayout><FranchisingNpsAlunos /></FranchisingLayout>} />
              <Route path="/franchising/loja-pontos" element={<FranchisingLayout><LojaAdmin /></FranchisingLayout>} />
              <Route path="/franchising/estrutura" element={<FranchisingLayout><EstruturaPedagogica /></FranchisingLayout>} />
              <Route path="/franchising/editor-cursos" element={<FranchisingLayout><EditorCursos /></FranchisingLayout>} />
              <Route path="/franchising/notificacoes" element={<FranchisingLayout><NotificacoesAdmin /></FranchisingLayout>} />
              <Route path="/franchising/fivecard" element={<FranchisingLayout><FiveCardAdmin /></FranchisingLayout>} />
              <Route path="/franchising/pedidos-livros" element={<FranchisingLayout><PedidosLivros /></FranchisingLayout>} />
              <Route path="/franchising/ranking-escolas" element={<FranchisingLayout><RankingEscolas /></FranchisingLayout>} />
              <Route path="/franchising/demandas" element={<FranchisingLayout><DemandasSistema /></FranchisingLayout>} />
              <Route path="/franchising/premios-brindes" element={<FranchisingLayout><PremiosBrindes /></FranchisingLayout>} />
             <Route path="/franchising/tutoriais" element={<Navigate to="/tutoriais" replace />} />
             <Route path="/tutoriais" element={<Tutoriais />} />
              <Route path="/franchising/estoque" element={<FranchisingLayout><EstoqueFranchising /></FranchisingLayout>} />
              <Route path="/franchising/relatorio-matriculas" element={<FranchisingLayout><RelatorioMatriculas /></FranchisingLayout>} />
              {/* Legacy redirects */}
              <Route path="/loja-admin" element={<Navigate to="/franchising/loja-pontos" replace />} />
              <Route path="/estrutura-pedagogica" element={<Navigate to="/franchising/estrutura" replace />} />
              <Route path="/notificacoes-admin" element={<Navigate to="/franchising/notificacoes" replace />} />
              <Route path="/fivecard-admin" element={<Navigate to="/franchising/fivecard" replace />} />
              <Route path="/editor-cursos" element={<Navigate to="/franchising/editor-cursos" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/matriculas" element={<Matriculas />} />
              <Route path="/escolas" element={<Escolas />} />
              <Route path="/usuarios" element={<Usuarios />} />
              <Route path="/relatorios" element={<Relatorios />} />
              <Route path="/metas" element={<Metas />} />
              <Route path="/livros" element={<Livros />} />
              <Route path="/agendamentos" element={<Agendamentos />} />
              <Route path="/crm" element={<CRM />} />
              <Route path="/ranking" element={<Ranking />} />
              <Route path="/times-comerciais" element={<TimesComerciais />} />
              <Route path="/consultores" element={<Consultores />} />
              <Route path="/consultores/acessos" element={<AcessosColaboradores />} />
              <Route path="/sons" element={<Sons />} />
              <Route path="/logs" element={<Logs />} />
              <Route path="/programa-pontos" element={<ProgramaPontos />} />
              <Route path="/loja-pedidos" element={<LojaPedidos />} />
              <Route path="/pedidos-admin" element={<PedidosAdmin />} />
              <Route path="/comissoes" element={<Comissoes />} />
              <Route path="/apresentacao" element={<Apresentacao />} />
              <Route path="/proposta/:token" element={<PropostaPublica />} />
              <Route path="/p/:token" element={<PropostaPublica />} />
              <Route path="/nps/:token" element={<NpsVoto />} />
              <Route path="/nps-pesquisa/:token" element={<NpsPesquisaVoto />} />
              <Route path="/nps-aluno/:token" element={<NpsAlunoVoto />} />
              <Route path="/nps-admin" element={<NpsAdmin />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
              <Route path="/diagnostico" element={<DiagnosticoFive />} />
              <Route path="/area-franqueado" element={<AreaFranqueado />} />
              <Route path="/asaas/conta" element={<AsaasConta />} />
              <Route path="/ranking-franqueados" element={<RankingFranqueados />} />
              <Route path="/pedagogico" element={<DashboardPedagogico />} />
              <Route path="/pedagogico/turmas" element={<TurmasPed />} />
              <Route path="/pedagogico/reposicoes" element={<ReposicoesPed />} />
              <Route path="/pedagogico/professores" element={<ProfessoresPed />} />
              <Route path="/pedagogico/provas" element={<ProvasPed />} />
              <Route path="/pedagogico/analises" element={<AnalisesPed />} />
              <Route path="/pedagogico/relatorio-ultraboost" element={<RelatorioUltraBoost />} />
              <Route path="/pedagogico/ranking-professores" element={<RankingProfessores />} />
              <Route path="/pedagogico/feedbacks-alunos" element={<FeedbacksAlunos />} />
              <Route path="/pedagogico/relatorios" element={<RelatoriosPed />} />
              <Route path="/pedagogico/relatorio-professor" element={<Navigate to="/pedagogico/relatorios" replace />} />
              <Route path="/pedagogico/chamados" element={<Navigate to="/chamados" replace />} />
              <Route path="/chamados" element={<Chamados />} />
              <Route path="/administrativo" element={<MinhaEscola />} />
              <Route path="/administrativo/financeiro" element={<FinanceiroPage />} />
              <Route path="/administrativo/receitas" element={<Navigate to="/administrativo/financeiro" replace />} />
              <Route path="/administrativo/despesas" element={<Navigate to="/administrativo/financeiro" replace />} />
              <Route path="/administrativo/planos" element={<PlanosPrecos />} />
              <Route path="/administrativo/contratos" element={<ContratosPage />} />
              <Route path="/administrativo/alunos" element={<AlunosAdmin />} />
              <Route path="/administrativo/retencao" element={<RetencaoPage />} />
              <Route path="/administrativo/troca-livros" element={<TrocaLivros />} />
              <Route path="/administrativo/estoque" element={<EstoquePage />} />
              <Route path="/administrativo/profissionalizante" element={<ProfissionalizantePage />} />
              <Route path="/profissionalizante" element={<ProfDashboard />} />
              <Route path="/profissionalizante/cursos" element={<ProfCursos />} />
              <Route path="/profissionalizante/alunos" element={<ProfAlunosPage />} />
              <Route path="/profissionalizante/turmas" element={<ProfTurmas />} />
              <Route path="/profissionalizante/financeiro" element={<ProfFinanceiro />} />
              <Route path="/profissionalizante/relatorios" element={<ProfRelatorios />} />
              <Route path="/sistema-five" element={<SistemaFiveLayout><SistemaFiveDashboard /></SistemaFiveLayout>} />
              <Route path="/sistema-five/empresas" element={<SistemaFiveLayout><SistemaFiveEmpresas /></SistemaFiveLayout>} />
              <Route path="/sistema-five/clientes" element={<SistemaFiveLayout><SistemaFiveClientes /></SistemaFiveLayout>} />
              <Route path="/sistema-five/fornecedores" element={<SistemaFiveLayout><SistemaFiveFornecedores /></SistemaFiveLayout>} />
              <Route path="/sistema-five/produtos" element={<SistemaFiveLayout><SistemaFiveProdutos /></SistemaFiveLayout>} />
              <Route path="/sistema-five/financeiro" element={<SistemaFiveLayout><SistemaFiveFinanceiro /></SistemaFiveLayout>} />
              <Route path="/sistema-five/contas" element={<SistemaFiveLayout><SistemaFiveContas /></SistemaFiveLayout>} />
              <Route path="/sistema-five/relatorios" element={<SistemaFiveLayout><SistemaFiveRelatorios /></SistemaFiveLayout>} />
              <Route path="/marketing" element={<MarketingBiblioteca />} />
              <Route path="/marketing/templates/novo" element={<MarketingTemplateForm />} />
              <Route path="/marketing/templates/:id/editar" element={<MarketingTemplateForm />} />
              <Route path="/marketing/editor/:templateId" element={<MarketingEditor />} />
              <Route path="/marketing/projetos" element={<MarketingProjetos />} />
              <Route path="/marketing/categorias" element={<MarketingCategorias />} />
              <Route path="/blog" element={<BlogFeed />} />
              <Route path="/blog/:id" element={<BlogMateria />} />
              <Route path="/blog/admin" element={<BlogAdmin />} />
              <Route path="/blog/admin/novo" element={<BlogEditor />} />
              <Route path="/blog/admin/:id/editar" element={<BlogEditor />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
          </AuthProvider>
          </ImpersonationProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
