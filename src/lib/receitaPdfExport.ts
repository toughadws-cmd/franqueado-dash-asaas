import jsPDF from 'jspdf';

interface ComprovanteData {
  alunoNome: string;
  tipoReceita: string;
  valor: number;
  parcela: string;
  dataVencimento: string;
  dataPagamento: string;
  escolaNome: string;
  observacoes?: string;
  acrescimoAtraso?: number;
  livroNome?: string;
}

const TIPOS_LABEL: Record<string, string> = {
  mensalidade: 'Mensalidade',
  material: 'Material Didático',
  taxa_matricula: 'Taxa de Matrícula',
  cantina: 'Cantina',
  multa_rescisao: 'Multa Rescisão',
  reposicao: 'Reposição',
  renegociacao: 'Renegociação',
};

// Five logo (purple) - 120x120 PNG base64
const FIVE_LOGO_BASE64 = 'data:image/png;base64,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';

export function generateComprovantePagamento(data: ComprovanteData) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // ── HEADER (purple background) ──
  doc.setFillColor(26, 17, 69); // #1a1145
  doc.rect(0, 0, pageWidth, 44, 'F');

  // Logo
  try {
    doc.addImage(FIVE_LOGO_BASE64, 'PNG', margin, 6, 32, 32);
  } catch {
    // fallback: skip logo if addImage fails
  }

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('COMPROVANTE DE PAGAMENTO', pageWidth / 2 + 8, 22, { align: 'center' });

  // Subtitle - school name
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 190, 230);
  doc.text(data.escolaNome, pageWidth / 2 + 8, 34, { align: 'center' });

  // ── STUDENT & PAYMENT INFO BOX ──
  const boxY = 54;
  const hasLivro = data.tipoReceita === 'material' && !!data.livroNome;
  const boxHeight = hasLivro ? 83 : 72;

  // Box background
  doc.setFillColor(248, 247, 252); // light purple tint
  doc.roundedRect(margin, boxY, contentWidth, boxHeight, 4, 4, 'F');

  // Box border
  doc.setDrawColor(200, 190, 230);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, boxY, contentWidth, boxHeight, 4, 4, 'S');

  // Fields
  const fieldStartX = margin + 8;
  const valueStartX = margin + 55;
  let y = boxY + 14;
  const lineH = 11;

  const addField = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(80, 70, 110);
    doc.text(label, fieldStartX, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 50);
    doc.text(value, valueStartX, y);
    y += lineH;
  };

  addField('Aluno:', data.alunoNome);
  addField('Tipo:', TIPOS_LABEL[data.tipoReceita] || data.tipoReceita);
  if (data.tipoReceita === 'material' && data.livroNome) {
    addField('Livro:', data.livroNome);
  }
  addField('Parcela:', data.parcela);
  addField('Vencimento:', data.dataVencimento);
  addField('Pagamento:', data.dataPagamento);

  // ── VALUE HIGHLIGHT CARD ──
  const valueBoxY = boxY + boxHeight + 12;
  const valueBoxH = 36;

  // Purple gradient-like background
  doc.setFillColor(26, 17, 69); // #1a1145
  doc.roundedRect(margin, valueBoxY, contentWidth, valueBoxH, 4, 4, 'F');

  // Label
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(200, 190, 230);
  doc.text('VALOR PAGO', pageWidth / 2, valueBoxY + 13, { align: 'center' });

  // Value
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  const valorFormatted = `R$ ${data.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  doc.text(valorFormatted, pageWidth / 2, valueBoxY + 28, { align: 'center' });

  // ── ACRÉSCIMO POR ATRASO ──
  let currentY = valueBoxY + valueBoxH + 14;

  if (data.acrescimoAtraso && data.acrescimoAtraso > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(180, 90, 30);
    doc.text('Acréscimo por atraso:', margin, currentY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 80);
    doc.text(
      `R$ ${data.acrescimoAtraso.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      margin + 50,
      currentY
    );
    currentY += 12;
  }

  if (data.observacoes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(80, 70, 110);
    doc.text('Observações:', margin, currentY);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 80);
    const obsLines = doc.splitTextToSize(data.observacoes, contentWidth - 2);
    doc.text(obsLines, margin, currentY + 10);
    currentY += 10 + obsLines.length * 5 + 8;
  }

  // ── SIGNATURE LINE ──
  currentY += 10;
  doc.setDrawColor(180, 170, 210);
  doc.setLineWidth(0.3);
  const sigLineWidth = 100;
  const sigLineX = (pageWidth - sigLineWidth) / 2;
  doc.line(sigLineX, currentY, sigLineX + sigLineWidth, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(130, 120, 160);
  doc.text('Assinatura', pageWidth / 2, currentY + 8, { align: 'center' });

  // ── FOOTER ──
  const footerY = 278;

  doc.setDrawColor(220, 215, 235);
  doc.setLineWidth(0.3);
  doc.line(margin, footerY - 6, pageWidth - margin, footerY - 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(150, 140, 170);
  const now = new Date();
  doc.text(
    `Documento gerado em ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}`,
    pageWidth / 2,
    footerY,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(26, 17, 69);
  doc.text('Five® — Sistema de Gestão', pageWidth / 2, footerY + 8, { align: 'center' });

  // ── DOWNLOAD ──
  const fileName = `recibo_${data.alunoNome.replace(/\s+/g, '_')}_${data.dataPagamento.replace(/\//g, '-')}.pdf`;
  doc.save(fileName);
}
