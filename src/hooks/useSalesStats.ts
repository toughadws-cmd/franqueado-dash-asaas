import { useMemo } from 'react';
import { useLivros } from './useLivros';

interface Matricula {
  id: string;
  escola_id: string;
  escola_nome?: string;
  livro_id: string | null;
  data_matricula: string;
  preco_final: number | null;
  preco_original: number | null;
  desconto_tipo: 'percentual' | 'valor_fixo' | 'preco_personalizado' | null;
  desconto_valor: number | null;
  taxa_matricula?: number | null;
  mensalidade?: number | null;
}

interface LivroPreco {
  livro_id: string;
  preco_venda: number;
}

interface Livro {
  id: string;
  nome: string;
  preco_custo: number | null;
}

export interface SalesStats {
  // Totais
  faturamentoBruto: number;
  faturamentoLiquido: number;
  custoTotal: number;
  lucroTotal: number;
  margemLucro: number;
  
  // Taxas e Mensalidades
  taxaMatriculaTotal: number;
  mensalidadeTotal: number;
  faturamentoCompleto: number; // faturamentoLiquido + taxas + mensalidades
  matriculasComTaxa: number;
  matriculasComMensalidade: number;
  
  // Descontos
  descontosTotal: number;
  descontosMedio: number;
  descontosPorTipo: {
    percentual: number;
    valorFixo: number;
    personalizado: number;
  };
  
  // Por Período (últimos 6 meses)
  byMonth: {
    month: string;
    faturamento: number;
    custo: number;
    lucro: number;
    taxaMatricula: number;
    mensalidade: number;
  }[];
  
  // Por Livro
  byLivro: {
    livroId: string;
    livroNome: string;
    quantidade: number;
    faturamento: number;
    custo: number;
    lucro: number;
    margem: number;
  }[];
  
  // Por Escola
  byEscola: {
    escolaId: string;
    escolaNome: string;
    faturamento: number;
    custo: number;
    lucro: number;
    margem: number;
  }[];
  
  // Indicadores
  hasData: boolean;
  incompleteData: boolean;
}

interface UseSalesStatsOptions {
  matriculas: Matricula[];
  livrosPrecos?: LivroPreco[];
}

export function useSalesStats({ matriculas, livrosPrecos = [] }: UseSalesStatsOptions): SalesStats {
  const { livros } = useLivros();
  
  const stats = useMemo(() => {
    // Mapa de preços de venda por livro
    const precosVendaMap = new Map<string, number>();
    livrosPrecos.forEach((lp) => {
      precosVendaMap.set(lp.livro_id, lp.preco_venda);
    });
    
    // Mapa de livros para nome e preço de custo
    const livrosMap = new Map<string, Livro>();
    livros.forEach((l) => {
      livrosMap.set(l.id, l);
    });
    
    let faturamentoBruto = 0;
    let faturamentoLiquido = 0;
    let custoTotal = 0;
    let taxaMatriculaTotal = 0;
    let mensalidadeTotal = 0;
    let matriculasComTaxa = 0;
    let matriculasComMensalidade = 0;
    let incompleteDataCount = 0;
    
    const descontosPorTipo = {
      percentual: 0,
      valorFixo: 0,
      personalizado: 0,
    };
    
    // Maps para agregação
    const byLivroMap = new Map<string, {
      nome: string;
      quantidade: number;
      faturamento: number;
      custo: number;
    }>();
    
    const byEscolaMap = new Map<string, {
      nome: string;
      faturamento: number;
      custo: number;
    }>();
    
    // Últimos 6 meses
    const now = new Date();
    const monthlyData = new Map<string, { faturamento: number; custo: number; taxaMatricula: number; mensalidade: number }>();
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthlyData.set(key, { faturamento: 0, custo: 0, taxaMatricula: 0, mensalidade: 0 });
    }
    
    matriculas.forEach((m) => {
      const livro = m.livro_id ? livrosMap.get(m.livro_id) : null;
      const precoVendaEscola = m.livro_id ? precosVendaMap.get(m.livro_id) : null;
      const precoCusto = livro?.preco_custo ?? 0;
      
      // Calcular faturamento: preco_final > preco_original > preco_venda_escola > preco_custo
      let precoFinal = m.preco_final;
      let precoOriginal = m.preco_original;
      
      if (precoFinal === null && precoOriginal === null) {
        // Sem preço registrado - usar preço de venda da escola ou custo
        precoFinal = precoVendaEscola ?? precoCusto;
        precoOriginal = precoFinal;
        incompleteDataCount++;
      } else if (precoFinal === null) {
        precoFinal = precoOriginal ?? precoVendaEscola ?? precoCusto;
      }
      
      if (precoOriginal === null) {
        precoOriginal = precoFinal;
      }
      
      const faturamentoItem = precoFinal ?? 0;
      const faturamentoBrutoItem = precoOriginal ?? faturamentoItem;
      const custoItem = precoCusto;
      const descontoItem = faturamentoBrutoItem - faturamentoItem;
      
      faturamentoBruto += faturamentoBrutoItem;
      faturamentoLiquido += faturamentoItem;
      custoTotal += custoItem;
      
      // Taxa de matrícula e mensalidade
      if (m.taxa_matricula && m.taxa_matricula > 0) {
        taxaMatriculaTotal += m.taxa_matricula;
        matriculasComTaxa++;
      }
      if (m.mensalidade && m.mensalidade > 0) {
        mensalidadeTotal += m.mensalidade;
        matriculasComMensalidade++;
      }
      
      // Descontos por tipo
      if (m.desconto_tipo && descontoItem > 0) {
        switch (m.desconto_tipo) {
          case 'percentual':
            descontosPorTipo.percentual += descontoItem;
            break;
          case 'valor_fixo':
            descontosPorTipo.valorFixo += descontoItem;
            break;
          case 'preco_personalizado':
            descontosPorTipo.personalizado += descontoItem;
            break;
        }
      }
      
      // Por Livro
      if (m.livro_id && livro) {
        const current = byLivroMap.get(m.livro_id) || {
          nome: livro.nome,
          quantidade: 0,
          faturamento: 0,
          custo: 0,
        };
        byLivroMap.set(m.livro_id, {
          nome: livro.nome,
          quantidade: current.quantidade + 1,
          faturamento: current.faturamento + faturamentoItem,
          custo: current.custo + custoItem,
        });
      }
      
      // Por Escola
      const escolaCurrent = byEscolaMap.get(m.escola_id) || {
        nome: m.escola_nome || 'Desconhecida',
        faturamento: 0,
        custo: 0,
      };
      byEscolaMap.set(m.escola_id, {
        nome: m.escola_nome || escolaCurrent.nome,
        faturamento: escolaCurrent.faturamento + faturamentoItem,
        custo: escolaCurrent.custo + custoItem,
      });
      
      // Por Mês
      const matriculaDate = new Date(m.data_matricula);
      const monthKey = matriculaDate.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (monthlyData.has(monthKey)) {
        const monthCurrent = monthlyData.get(monthKey)!;
        monthlyData.set(monthKey, {
          faturamento: monthCurrent.faturamento + faturamentoItem,
          custo: monthCurrent.custo + custoItem,
          taxaMatricula: monthCurrent.taxaMatricula + (m.taxa_matricula ?? 0),
          mensalidade: monthCurrent.mensalidade + (m.mensalidade ?? 0),
        });
      }
    });
    
    const lucroTotal = faturamentoLiquido - custoTotal;
    const faturamentoCompleto = faturamentoLiquido + taxaMatriculaTotal + mensalidadeTotal;
    const margemLucro = faturamentoLiquido > 0 ? (lucroTotal / faturamentoLiquido) * 100 : 0;
    const descontosTotal = faturamentoBruto - faturamentoLiquido;
    const descontosMedio = faturamentoBruto > 0 ? (descontosTotal / faturamentoBruto) * 100 : 0;
    
    // Converter maps para arrays
    const byLivro = Array.from(byLivroMap.entries()).map(([livroId, data]) => {
      const lucro = data.faturamento - data.custo;
      const margem = data.faturamento > 0 ? (lucro / data.faturamento) * 100 : 0;
      return {
        livroId,
        livroNome: data.nome,
        quantidade: data.quantidade,
        faturamento: data.faturamento,
        custo: data.custo,
        lucro,
        margem,
      };
    }).sort((a, b) => b.lucro - a.lucro);
    
    const byEscola = Array.from(byEscolaMap.entries()).map(([escolaId, data]) => {
      const lucro = data.faturamento - data.custo;
      const margem = data.faturamento > 0 ? (lucro / data.faturamento) * 100 : 0;
      return {
        escolaId,
        escolaNome: data.nome,
        faturamento: data.faturamento,
        custo: data.custo,
        lucro,
        margem,
      };
    }).sort((a, b) => b.lucro - a.lucro);
    
    const byMonth = Array.from(monthlyData.entries()).map(([month, data]) => ({
      month,
      faturamento: data.faturamento,
      custo: data.custo,
      lucro: data.faturamento - data.custo,
      taxaMatricula: data.taxaMatricula,
      mensalidade: data.mensalidade,
    }));
    
    return {
      faturamentoBruto,
      faturamentoLiquido,
      custoTotal,
      lucroTotal,
      margemLucro,
      taxaMatriculaTotal,
      mensalidadeTotal,
      faturamentoCompleto,
      matriculasComTaxa,
      matriculasComMensalidade,
      descontosTotal,
      descontosMedio,
      descontosPorTipo,
      byMonth,
      byLivro,
      byEscola,
      hasData: matriculas.length > 0,
      incompleteData: incompleteDataCount > 0,
    };
  }, [matriculas, livrosPrecos, livros]);
  
  return stats;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`;
}
