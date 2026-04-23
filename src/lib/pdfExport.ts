import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MatriculaData {
  escola_nome?: string | null;
  data_matricula: string;
  registrador_nome?: string | null;
  created_at: string;
}

interface EscolaStats {
  escola_id: string;
  escola_nome: string;
  count: number;
}

interface MonthStats {
  month: string;
  count: number;
}

interface ConsultorStats {
  user_id: string;
  consultor_nome: string;
  count: number;
}

interface LivroStats {
  livro_id: string;
  livro_nome: string;
  count: number;
}

interface ReportStats {
  total: number;
  thisMonth: number;
  byEscola: EscolaStats[];
  byMonth: MonthStats[];
  byConsultor: ConsultorStats[];
  byLivro: LivroStats[];
}

interface PreviousStats {
  total: number;
  byEscola: EscolaStats[];
  byConsultor: ConsultorStats[];
  byLivro: LivroStats[];
}

interface PeriodComparisonData {
  name: string;
  atual: number;
  anterior: number;
}

// Calculate variation percentage
function calculateVariation(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

// Draw line comparison chart for period comparison
function drawLineComparisonChart(
  doc: jsPDF,
  data: PeriodComparisonData[],
  startX: number,
  startY: number,
  chartWidth: number,
  chartHeight: number
) {
  if (data.length === 0) return;

  // Background
  doc.setFillColor(248, 248, 248);
  doc.roundedRect(startX, startY, chartWidth, chartHeight, 3, 3, 'F');

  const padding = 15;
  const graphWidth = chartWidth - padding * 2;
  const graphHeight = chartHeight - 45;
  const graphStartX = startX + padding;
  const graphStartY = startY + 15;

  // Find max value for scale
  const maxValue = Math.max(...data.flatMap(d => [d.atual, d.anterior]), 1);

  // Draw grid lines
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.3);
  for (let i = 0; i <= 4; i++) {
    const y = graphStartY + graphHeight - (i / 4) * graphHeight;
    doc.line(graphStartX, y, graphStartX + graphWidth, y);
    
    // Y-axis labels
    doc.setFontSize(6);
    doc.setTextColor(150, 150, 150);
    doc.text(Math.round((maxValue / 4) * i).toString(), startX + 3, y + 1);
  }

  // Calculate points
  const pointSpacing = data.length > 1 ? graphWidth / (data.length - 1) : graphWidth / 2;

  // Draw "atual" line (solid, dark)
  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(1.2);
  let prevX = 0, prevY = 0;
  
  data.forEach((item, index) => {
    const x = graphStartX + index * pointSpacing;
    const y = graphStartY + graphHeight - (item.atual / maxValue) * graphHeight;
    
    if (index > 0) {
      doc.line(prevX, prevY, x, y);
    }
    prevX = x;
    prevY = y;
    
    // Draw point
    doc.setFillColor(60, 60, 60);
    doc.circle(x, y, 1.5, 'F');
  });

  // Draw "anterior" line (dashed, gray)
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(1);
  prevX = 0;
  prevY = 0;
  
  data.forEach((item, index) => {
    const x = graphStartX + index * pointSpacing;
    const y = graphStartY + graphHeight - (item.anterior / maxValue) * graphHeight;
    
    if (index > 0) {
      // Draw dashed line manually
      const dashLength = 3;
      const gapLength = 2;
      const dx = x - prevX;
      const dy = y - prevY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.floor(distance / (dashLength + gapLength));
      
      for (let i = 0; i < steps; i++) {
        const startRatio = (i * (dashLength + gapLength)) / distance;
        const endRatio = Math.min((i * (dashLength + gapLength) + dashLength) / distance, 1);
        
        const x1 = prevX + dx * startRatio;
        const y1 = prevY + dy * startRatio;
        const x2 = prevX + dx * endRatio;
        const y2 = prevY + dy * endRatio;
        
        doc.line(x1, y1, x2, y2);
      }
    }
    prevX = x;
    prevY = y;
    
    // Draw point
    doc.setFillColor(160, 160, 160);
    doc.circle(x, y, 1.5, 'F');
  });

  // X-axis labels
  doc.setFontSize(6);
  doc.setTextColor(100, 100, 100);
  const labelStep = Math.ceil(data.length / 8);
  data.forEach((item, index) => {
    if (index % labelStep === 0 || index === data.length - 1) {
      const x = graphStartX + index * pointSpacing;
      doc.text(item.name, x, graphStartY + graphHeight + 8, { align: 'center' });
    }
  });

  // Legend
  const legendY = startY + chartHeight - 8;
  doc.setFillColor(60, 60, 60);
  doc.rect(startX + chartWidth - 90, legendY - 3, 10, 2, 'F');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.text('Atual', startX + chartWidth - 78, legendY);

  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.5);
  for (let i = 0; i < 3; i++) {
    doc.line(startX + chartWidth - 50 + i * 4, legendY - 2, startX + chartWidth - 48 + i * 4, legendY - 2);
  }
  doc.setTextColor(120, 120, 120);
  doc.text('Anterior', startX + chartWidth - 38, legendY);

  doc.setTextColor(0, 0, 0);
}

// Draw enhanced summary cards with variations
function drawEnhancedSummaryCards(
  doc: jsPDF,
  currentStats: ReportStats,
  previousStats: PreviousStats,
  topSchool: EscolaStats | null,
  topConsultor: ConsultorStats | null,
  topLivro: LivroStats | null,
  startX: number,
  startY: number
) {
  const cardWidth = 44;
  const cardHeight = 38;
  const spacing = 3;

  const totalVariation = calculateVariation(currentStats.total, previousStats.total);

  const cards = [
    { 
      label: 'Total Período', 
      value: currentStats.total.toString(),
      variation: totalVariation,
      showVariation: true
    },
    { 
      label: 'Crescimento', 
      value: `${totalVariation >= 0 ? '+' : ''}${totalVariation}%`,
      isGrowth: true,
      variation: totalVariation
    },
    { 
      label: 'Escola Líder', 
      value: topSchool?.escola_nome || 'N/A',
      subValue: `${topSchool?.count || 0} matr.`
    },
    { 
      label: 'Consultor Líder', 
      value: topConsultor?.consultor_nome || 'N/A',
      subValue: `${topConsultor?.count || 0} matr.`
    },
  ];

  cards.forEach((card, index) => {
    const x = startX + index * (cardWidth + spacing);

    // Card background
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'F');
    doc.setDrawColor(230, 230, 230);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'S');

    // Label
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 120, 120);
    doc.text(card.label, x + 3, startY + 8);

    // Value
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    if (card.isGrowth) {
      doc.setTextColor(card.variation >= 0 ? 34 : 185, card.variation >= 0 ? 139 : 28, card.variation >= 0 ? 34 : 28);
    } else {
      doc.setTextColor(40, 40, 40);
    }
    const displayValue = card.value.length > 12 ? card.value.substring(0, 10) + '..' : card.value;
    doc.text(displayValue, x + 3, startY + 19);

    // Variation indicator
    if (card.showVariation && card.variation !== undefined) {
      doc.setFontSize(6);
      const varColor = card.variation >= 0 ? { r: 34, g: 139, b: 34 } : { r: 185, g: 28, b: 28 };
      doc.setTextColor(varColor.r, varColor.g, varColor.b);
      const arrow = card.variation >= 0 ? '↑' : '↓';
      doc.text(`${arrow} ${Math.abs(card.variation)}% vs ant.`, x + 3, startY + 28);
    }

    if (card.subValue) {
      doc.setFontSize(6);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(card.subValue, x + 3, startY + 28);
    }
  });

  doc.setTextColor(0, 0, 0);
}

// Draw horizontal bar chart for schools
function drawHorizontalBarChart(
  doc: jsPDF,
  data: EscolaStats[],
  total: number,
  startX: number,
  startY: number,
  chartWidth: number
) {
  const maxItems = Math.min(data.length, 6);
  const barHeight = 10;
  const spacing = 14;
  const maxBarWidth = chartWidth - 75;

  const sortedData = [...data].sort((a, b) => b.count - a.count).slice(0, maxItems);
  const maxValue = sortedData[0]?.count || 1;

  sortedData.forEach((item, index) => {
    const y = startY + index * spacing;
    const barWidth = (item.count / maxValue) * maxBarWidth;

    // School name (truncated)
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    const truncatedName = item.escola_nome.length > 18 
      ? item.escola_nome.substring(0, 15) + '...' 
      : item.escola_nome;
    doc.text(truncatedName, startX, y + 6);

    // Bar
    const barStartX = startX + 50;
    const grayShade = 60 + (index * 25);
    doc.setFillColor(grayShade, grayShade, grayShade);
    doc.roundedRect(barStartX, y, barWidth, barHeight, 1, 1, 'F');

    // Count and percentage
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 40, 40);
    const percentage = Math.round((item.count / total) * 100);
    doc.text(`${item.count} (${percentage}%)`, barStartX + barWidth + 3, y + 7);
  });

  doc.setTextColor(0, 0, 0);
}

// Draw variations table (gainers and losers)
function drawVariationsSection(
  doc: jsPDF,
  currentStats: EscolaStats[],
  previousStats: EscolaStats[],
  startX: number,
  startY: number,
  pageWidth: number
): number {
  const previousMap = new Map(previousStats.map(s => [s.escola_id, s.count]));
  
  const variations = currentStats.map(escola => ({
    escola_id: escola.escola_id,
    escola_nome: escola.escola_nome,
    currentCount: escola.count,
    previousCount: previousMap.get(escola.escola_id) || 0,
    absoluteChange: escola.count - (previousMap.get(escola.escola_id) || 0),
    variation: calculateVariation(escola.count, previousMap.get(escola.escola_id) || 0)
  }));

  // Also add schools that were only in previous period
  previousStats.forEach(prev => {
    if (!currentStats.find(c => c.escola_id === prev.escola_id)) {
      variations.push({
        escola_id: prev.escola_id,
        escola_nome: prev.escola_nome,
        currentCount: 0,
        previousCount: prev.count,
        absoluteChange: -prev.count,
        variation: -100
      });
    }
  });

  const sorted = [...variations].sort((a, b) => Math.abs(b.absoluteChange) - Math.abs(a.absoluteChange));
  const topGainers = sorted.filter(v => v.absoluteChange > 0).slice(0, 5);
  const topLosers = sorted.filter(v => v.absoluteChange < 0).slice(0, 5);

  // Draw title
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Variações por Escola', startX, startY);

  const tableY = startY + 5;
  const halfWidth = (pageWidth - 28 - 10) / 2;

  // Gainers table
  if (topGainers.length > 0) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(34, 139, 34);
    doc.text('↑ Maiores Crescimentos', startX, tableY + 6);

    const gainersData = topGainers.map(v => [
      v.escola_nome.length > 18 ? v.escola_nome.substring(0, 15) + '...' : v.escola_nome,
      v.previousCount.toString(),
      v.currentCount.toString(),
      `+${v.variation}%`
    ]);

    autoTable(doc, {
      startY: tableY + 8,
      head: [['Escola', 'Ant.', 'Atual', 'Var.']],
      body: gainersData,
      theme: 'plain',
      margin: { left: startX },
      tableWidth: halfWidth,
      headStyles: {
        fillColor: [220, 252, 231],
        textColor: [22, 101, 52],
        fontStyle: 'bold',
        fontSize: 7
      },
      bodyStyles: {
        fontSize: 7
      },
      columnStyles: {
        0: { cellWidth: halfWidth - 40 },
        1: { halign: 'center', cellWidth: 12 },
        2: { halign: 'center', cellWidth: 12 },
        3: { halign: 'center', cellWidth: 16, textColor: [34, 139, 34] }
      }
    });
  }

  // Losers table
  if (topLosers.length > 0) {
    const losersStartX = startX + halfWidth + 10;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text('↓ Maiores Quedas', losersStartX, tableY + 6);

    const losersData = topLosers.map(v => [
      v.escola_nome.length > 18 ? v.escola_nome.substring(0, 15) + '...' : v.escola_nome,
      v.previousCount.toString(),
      v.currentCount.toString(),
      `${v.variation}%`
    ]);

    autoTable(doc, {
      startY: tableY + 8,
      head: [['Escola', 'Ant.', 'Atual', 'Var.']],
      body: losersData,
      theme: 'plain',
      margin: { left: losersStartX },
      tableWidth: halfWidth,
      headStyles: {
        fillColor: [254, 226, 226],
        textColor: [153, 27, 27],
        fontStyle: 'bold',
        fontSize: 7
      },
      bodyStyles: {
        fontSize: 7
      },
      columnStyles: {
        0: { cellWidth: halfWidth - 40 },
        1: { halign: 'center', cellWidth: 12 },
        2: { halign: 'center', cellWidth: 12 },
        3: { halign: 'center', cellWidth: 16, textColor: [185, 28, 28] }
      }
    });
  }

  doc.setTextColor(0, 0, 0);
  
  const tableRows = Math.max(topGainers.length, topLosers.length);
  return tableY + 12 + (tableRows * 8) + 15;
}

// Draw livros ranking
function drawLivrosRanking(
  doc: jsPDF,
  livros: LivroStats[],
  total: number,
  startX: number,
  startY: number,
  chartWidth: number
): number {
  if (livros.length === 0) return startY;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Ranking por Livro', startX, startY);

  const maxItems = Math.min(livros.length, 6);
  const barHeight = 10;
  const spacing = 14;
  const maxBarWidth = chartWidth - 70;

  const sortedLivros = [...livros].sort((a, b) => b.count - a.count).slice(0, maxItems);
  const maxValue = sortedLivros[0]?.count || 1;

  sortedLivros.forEach((item, index) => {
    const y = startY + 8 + index * spacing;
    const barWidth = (item.count / maxValue) * maxBarWidth;

    // Book name
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    const truncatedName = item.livro_nome.length > 16 
      ? item.livro_nome.substring(0, 13) + '...' 
      : item.livro_nome;
    doc.text(truncatedName, startX, y + 6);

    // Bar
    const barStartX = startX + 42;
    const grayShade = 80 + (index * 20);
    doc.setFillColor(grayShade, grayShade, grayShade);
    doc.roundedRect(barStartX, y, barWidth, barHeight, 1, 1, 'F');

    // Count and percentage
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 40, 40);
    const percentage = Math.round((item.count / total) * 100);
    doc.text(`${item.count} (${percentage}%)`, barStartX + barWidth + 3, y + 7);
  });

  doc.setTextColor(0, 0, 0);
  return startY + 8 + maxItems * spacing + 10;
}

export function exportReportToPDF(
  matriculas: MatriculaData[],
  stats: ReportStats,
  previousStats: PreviousStats,
  periodComparisonData: PeriodComparisonData[],
  periodLabel: string,
  selectedEscola?: string
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  // Header bar
  doc.setFillColor(50, 50, 50);
  doc.rect(0, 0, pageWidth, 32, 'F');
  
  // Title
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('Relatório de Matrículas', pageWidth / 2, 15, { align: 'center' });
  
  // Subtitle with period and date
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 200, 200);
  let subtitle = `${periodLabel} • Gerado em ${format(new Date(), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}`;
  
  if (selectedEscola && selectedEscola !== 'all') {
    const escola = stats.byEscola.find(e => e.escola_id === selectedEscola);
    if (escola) {
      subtitle = `${escola.escola_nome} • ${subtitle}`;
    }
  }
  doc.text(subtitle, pageWidth / 2, 25, { align: 'center' });
  
  doc.setTextColor(0, 0, 0);
  
  // Top performers
  const topSchool = stats.byEscola.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    stats.byEscola[0] || null
  );
  
  const topConsultor = stats.byConsultor.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    stats.byConsultor[0] || null
  );

  const topLivro = stats.byLivro.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    stats.byLivro[0] || null
  );
  
  // Enhanced Summary Cards
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Resumo do Período', 14, 42);
  drawEnhancedSummaryCards(doc, stats, previousStats, topSchool, topConsultor, topLivro, 14, 46);
  
  // Period Comparison Chart
  if (periodComparisonData && periodComparisonData.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Comparação de Períodos', 14, 96);
    drawLineComparisonChart(doc, periodComparisonData, 14, 100, pageWidth - 28, 55);
  }
  
  // School ranking chart (only for admin view with all schools)
  if ((!selectedEscola || selectedEscola === 'all') && stats.byEscola.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Ranking por Escola', 14, 168);
    drawHorizontalBarChart(doc, stats.byEscola, stats.total, 14, 174, pageWidth - 28);
  }
  
  // Add new page for variations and details
  doc.addPage();
  
  // Variations section
  let currentY = 20;
  if ((!selectedEscola || selectedEscola === 'all') && stats.byEscola.length > 0) {
    currentY = drawVariationsSection(doc, stats.byEscola, previousStats.byEscola, 14, currentY, pageWidth);
  }
  
  // Livros ranking
  if (stats.byLivro.length > 0) {
    currentY = drawLivrosRanking(doc, stats.byLivro, stats.total, 14, currentY + 5, pageWidth - 28);
  }
  
  // Consultant ranking table
  if (stats.byConsultor && stats.byConsultor.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Ranking por Consultor', 14, currentY + 5);
    
    const consultorData = stats.byConsultor
      .slice(0, 15)
      .map((consultor, index) => {
        const prevConsultor = previousStats.byConsultor.find(c => c.user_id === consultor.user_id);
        const variation = calculateVariation(consultor.count, prevConsultor?.count || 0);
        const varSymbol = variation >= 0 ? '↑' : '↓';
        return [
          (index + 1).toString(),
          consultor.consultor_nome.length > 25 ? consultor.consultor_nome.substring(0, 22) + '...' : consultor.consultor_nome,
          consultor.count.toString(),
          `${Math.round((consultor.count / stats.total) * 100)}%`,
          `${varSymbol}${Math.abs(variation)}%`
        ];
      });
    
    autoTable(doc, {
      startY: currentY + 10,
      head: [['#', 'Consultor', 'Matr.', '% Total', 'Var.']],
      body: consultorData,
      theme: 'striped',
      headStyles: {
        fillColor: [70, 70, 70],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 8
      },
      alternateRowStyles: {
        fillColor: [248, 248, 248]
      },
      styles: {
        fontSize: 8,
        cellPadding: 3
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        2: { halign: 'center', cellWidth: 18 },
        3: { halign: 'center', cellWidth: 20 },
        4: { halign: 'center', cellWidth: 18 }
      }
    });
  }
  
  // School detail table with variations
  if ((!selectedEscola || selectedEscola === 'all') && stats.byEscola.length > 0) {
    const detailStartY = (doc as any).lastAutoTable?.finalY + 15 || 20;
    
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Detalhamento por Escola', 14, detailStartY);
    
    const previousMap = new Map(previousStats.byEscola.map(s => [s.escola_id, s.count]));
    
    const rankingData = stats.byEscola
      .sort((a, b) => b.count - a.count)
      .map((escola, index) => {
        const prevCount = previousMap.get(escola.escola_id) || 0;
        const variation = calculateVariation(escola.count, prevCount);
        const varSymbol = variation >= 0 ? '↑' : '↓';
        return [
          (index + 1).toString(),
          escola.escola_nome,
          prevCount.toString(),
          escola.count.toString(),
          `${varSymbol}${Math.abs(variation)}%`
        ];
      });
    
    autoTable(doc, {
      startY: detailStartY + 5,
      head: [['#', 'Escola', 'Anterior', 'Atual', 'Variação']],
      body: rankingData,
      theme: 'striped',
      headStyles: {
        fillColor: [60, 60, 60],
        textColor: 255,
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [248, 248, 248]
      },
      styles: {
        fontSize: 8,
        cellPadding: 3
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        2: { halign: 'center', cellWidth: 22 },
        3: { halign: 'center', cellWidth: 22 },
        4: { halign: 'center', cellWidth: 22 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          const value = data.cell.text[0];
          if (value.startsWith('↑')) {
            data.cell.styles.textColor = [34, 139, 34];
          } else if (value.startsWith('↓')) {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }
      }
    });
  }
  
  // Enrollments detail table
  const startY = (doc as any).lastAutoTable?.finalY + 15 || 25;
  
  // Check if we need a new page
  if (startY > 240) {
    doc.addPage();
  }
  
  const matriculasStartY = startY > 240 ? 20 : startY;
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Detalhamento de Matrículas', 14, matriculasStartY);
  
  const matriculasData = matriculas.slice(0, 80).map(m => [
    m.escola_nome || 'N/A',
    format(new Date(m.data_matricula), 'dd/MM/yyyy'),
    m.registrador_nome || 'N/A',
    format(new Date(m.created_at), 'dd/MM/yyyy HH:mm')
  ]);
  
  autoTable(doc, {
    startY: matriculasStartY + 5,
    head: [['Escola', 'Data Matrícula', 'Registrado por', 'Data Registro']],
    body: matriculasData,
    theme: 'striped',
    headStyles: {
      fillColor: [60, 60, 60],
      textColor: 255,
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [248, 248, 248]
    },
    styles: {
      fontSize: 7,
      cellPadding: 2
    },
    didDrawPage: (data) => {
      // Footer
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      doc.text(
        `Página ${data.pageNumber}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: 'center' }
      );
      doc.setTextColor(0, 0, 0);
    }
  });
  
  if (matriculas.length > 80) {
    const finalY = (doc as any).lastAutoTable?.finalY + 5 || 200;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 100, 100);
    doc.text(
      `* Exibindo as primeiras 80 de ${matriculas.length} matrículas. Exporte em CSV para dados completos.`,
      14,
      finalY
    );
    doc.setTextColor(0, 0, 0);
  }
  
  // Save the PDF
  const filename = `relatorio_matriculas_${format(new Date(), 'yyyy-MM-dd')}.pdf`;
  doc.save(filename);
}

// ── Simple tabular PDF report (Franchising) ──────────────────────────

interface SimpleReportEscola {
  escola_nome: string;
  count: number;
}

interface SimpleReportLivro {
  livro_nome: string;
  count: number;
}

export function exportSimpleReportPDF(
  escolaStats: SimpleReportEscola[],
  livroStats: SimpleReportLivro[],
  periodLabel: string,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const now = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  // Header
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório de Matrículas por Escola', pageWidth / 2, 20, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Período: ${periodLabel}`, pageWidth / 2, 28, { align: 'center' });
  doc.text(`Gerado em: ${now}`, pageWidth / 2, 34, { align: 'center' });

  // School table
  const totalMatriculas = escolaStats.reduce((s, e) => s + e.count, 0);

  const schoolRows = escolaStats
    .sort((a, b) => b.count - a.count)
    .map((e) => [
      e.escola_nome,
      String(e.count),
      totalMatriculas > 0 ? ((e.count / totalMatriculas) * 100).toFixed(1) + '%' : '0%',
    ]);

  autoTable(doc, {
    startY: 42,
    head: [['Escola', 'Qtd', '%']],
    body: schoolRows,
    foot: [['TOTAL', String(totalMatriculas), '100%']],
    theme: 'striped',
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold', halign: 'left' },
    footStyles: { fillColor: [229, 231, 235], textColor: [0, 0, 0], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 25 },
      2: { halign: 'center', cellWidth: 25 },
    },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // Book table
  const lastTableY = (doc as any).lastAutoTable?.finalY ?? 120;
  const totalLivros = livroStats.reduce((s, l) => s + l.count, 0);

  const bookRows = livroStats
    .sort((a, b) => b.count - a.count)
    .map((l) => [
      l.livro_nome || '(sem livro)',
      String(l.count),
      totalLivros > 0 ? ((l.count / totalLivros) * 100).toFixed(1) + '%' : '0%',
    ]);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('Matrículas por Livro', 14, lastTableY + 14);

  autoTable(doc, {
    startY: lastTableY + 20,
    head: [['Livro', 'Qtd', '%']],
    body: bookRows,
    foot: [['TOTAL', String(totalLivros), '100%']],
    theme: 'striped',
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold', halign: 'left' },
    footStyles: { fillColor: [229, 231, 235], textColor: [0, 0, 0], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 25 },
      2: { halign: 'center', cellWidth: 25 },
    },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // Footer with pagination
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(150);
    doc.text(
      `Página ${i} de ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' },
    );
    doc.setTextColor(0);
  }

  const filename = `relatorio_matriculas_simples_${format(new Date(), 'yyyy-MM-dd')}.pdf`;
  doc.save(filename);
}
