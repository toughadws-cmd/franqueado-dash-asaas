import jsPDF from 'jspdf';

interface ContratoData {
  nomeAluno: string;
  cpfAluno: string;
  rgAluno?: string;
  dataNascimento: string;
  enderecoAluno?: string;
  nacionalidadeAluno?: string;
  estadoCivilAluno?: string;
  profissaoAluno?: string;
  responsavelNome?: string;
  responsavelCpf?: string;
  escolaNome: string;
  valorMensalidade: number;
  valorMaterial: number;
  taxaMatricula: number;
  quantidadeParcelas: number;
  dataInicio: string;
  dataFim?: string;
  turmaNome?: string;
  planoNome?: string;
  clausulas: string[];
  templateConteudo?: string;
  razaoSocial?: string;
  cnpj?: string;
  enderecoEscola?: string;
  socioNome?: string;
  socioNacionalidade?: string;
  socioEstadoCivil?: string;
  socioProfissao?: string;
  socioCpf?: string;
  socioRg?: string;
  socioEndereco?: string;
  socios?: Array<{ nome: string; nacionalidade: string; estado_civil: string; profissao: string; cpf: string; rg: string; endereco: string }>;
  cidadeFranquia?: string;
  papelTimbradoUrl?: string;
  valorMensalidadeOriginal?: number;
  percentualDesconto?: number;
  diaVencimento?: number;
  parcelasMaterial?: number;
  valorParcelaMaterial?: number;
  dataPrimeiraMensalidade?: string;
  cursoNome?: string;
  testemunha1Nome?: string;
  testemunha1Cpf?: string;
  testemunha2Nome?: string;
  testemunha2Cpf?: string;
  alunoMaiorDeIdade?: boolean;
}

// --- Constants ---
const MARGIN_LEFT = 25;
const TEXT_WIDTH = 160;
const LINE_HEIGHT = 5;
const PAGE_BOTTOM = 265;
const FIRST_PAGE_Y = 45;
const SUBSEQUENT_PAGE_Y = 35;

// --- Helpers ---

function formatCurrency(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

function replacePlaceholders(text: string, data: ContratoData): string {
  const valorParcelaMaterial = data.valorParcelaMaterial ?? (
    data.parcelasMaterial && data.parcelasMaterial > 0
      ? data.valorMaterial / data.parcelasMaterial
      : data.valorMaterial
  );

  const now = new Date();
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const dataContratoExtenso = `${now.getDate()} de ${meses[now.getMonth()]} de ${now.getFullYear()}`;

  // Build concatenated socio values for legacy placeholders
  const allSocios = data.socios && data.socios.length > 0
    ? data.socios
    : data.socioNome
      ? [{ nome: data.socioNome || '', nacionalidade: data.socioNacionalidade || '', estado_civil: data.socioEstadoCivil || '', profissao: data.socioProfissao || '', cpf: data.socioCpf || '', rg: data.socioRg || '', endereco: data.socioEndereco || '' }]
      : [];

  const joinField = (field: keyof typeof allSocios[0]) =>
    allSocios.map(s => s[field]).filter(Boolean).join(' e ') || '-';

  let result = text
    .replace(/\{\{nome_aluno\}\}/g, data.nomeAluno)
    .replace(/\{\{cpf_aluno\}\}/g, data.cpfAluno)
    .replace(/\{\{rg_aluno\}\}/g, data.rgAluno || '-')
    .replace(/\{\{data_nascimento\}\}/g, data.dataNascimento)
    .replace(/\{\{endereco_aluno\}\}/g, data.enderecoAluno || '-')
    .replace(/\{\{nacionalidade_aluno\}\}/g, data.nacionalidadeAluno || '-')
    .replace(/\{\{estado_civil_aluno\}\}/g, data.estadoCivilAluno || '-')
    .replace(/\{\{profissao_aluno\}\}/g, data.profissaoAluno || '-')
    .replace(/\{\{responsavel_nome\}\}/g, data.responsavelNome || '-')
    .replace(/\{\{responsavel_cpf\}\}/g, data.responsavelCpf || '-')
    .replace(/\{\{escola_nome\}\}/g, data.escolaNome)
    .replace(/\{\{valor_mensalidade\}\}/g, formatCurrency(data.valorMensalidade))
    .replace(/\{\{valor_material\}\}/g, formatCurrency(data.valorMaterial))
    .replace(/\{\{taxa_matricula\}\}/g, formatCurrency(data.taxaMatricula))
    .replace(/\{\{parcelas\}\}/g, String(data.quantidadeParcelas))
    .replace(/\{\{data_inicio\}\}/g, data.dataInicio)
    .replace(/\{\{data_fim\}\}/g, data.dataFim || '-')
    .replace(/\{\{turma\}\}/g, data.turmaNome || '-')
    .replace(/\{\{plano\}\}/g, data.planoNome || '-')
    .replace(/\{\{razao_social\}\}/g, data.razaoSocial || '-')
    .replace(/\{\{cnpj\}\}/g, data.cnpj || '-')
    .replace(/\{\{endereco_escola\}\}/g, data.enderecoEscola || '-')
    .replace(/\{\{socio_nome\}\}/g, joinField('nome'))
    .replace(/\{\{socio_cpf\}\}/g, joinField('cpf'))
    .replace(/\{\{socio_rg\}\}/g, joinField('rg'))
    .replace(/\{\{socio_nacionalidade\}\}/g, joinField('nacionalidade'))
    .replace(/\{\{socio_estado_civil\}\}/g, joinField('estado_civil'))
    .replace(/\{\{socio_profissao\}\}/g, joinField('profissao'))
    .replace(/\{\{socio_endereco\}\}/g, joinField('endereco'))
    .replace(/\{\{cidade_franquia\}\}/g, data.cidadeFranquia || '-')
    .replace(/\{\{valor_mensalidade_original\}\}/g, formatCurrency(data.valorMensalidadeOriginal ?? data.valorMensalidade))
    .replace(/\{\{percentual_desconto\}\}/g, data.percentualDesconto != null ? `${data.percentualDesconto.toFixed(0)}%` : '-')
    .replace(/\{\{dia_vencimento\}\}/g, data.diaVencimento != null ? String(data.diaVencimento) : '-')
    .replace(/\{\{parcelas_material\}\}/g, String(data.parcelasMaterial ?? 1))
    .replace(/\{\{valor_parcela_material\}\}/g, formatCurrency(valorParcelaMaterial))
    .replace(/\{\{data_primeira_mensalidade\}\}/g, data.dataPrimeiraMensalidade || '-')
    .replace(/\{\{curso_nome\}\}/g, data.cursoNome || '-')
    .replace(/\{\{cidade_escola\}\}/g, data.cidadeFranquia || '-')
    .replace(/\{\{quantidade_meses\}\}/g, String(data.quantidadeParcelas))
    .replace(/\{\{data_contrato\}\}/g, dataContratoExtenso);

  // Individual socio placeholders: {{socio_1_nome}}, {{socio_2_cpf}}, etc.
  for (let i = 0; i < allSocios.length; i++) {
    const s = allSocios[i];
    const n = i + 1;
    result = result
      .replace(new RegExp(`\\{\\{socio_${n}_nome\\}\\}`, 'g'), s.nome || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_cpf\\}\\}`, 'g'), s.cpf || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_rg\\}\\}`, 'g'), s.rg || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_nacionalidade\\}\\}`, 'g'), s.nacionalidade || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_estado_civil\\}\\}`, 'g'), s.estado_civil || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_profissao\\}\\}`, 'g'), s.profissao || '-')
      .replace(new RegExp(`\\{\\{socio_${n}_endereco\\}\\}`, 'g'), s.endereco || '-');
  }

  // Clean up any remaining individual socio placeholders (e.g. socio_3 when only 2 exist)
  result = result.replace(/\{\{socio_\d+_\w+\}\}/g, '-');

  return result;
}

async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.warn('Falha ao carregar imagem do timbrado:', response.status);
      return null;
    }
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        if (result && result.startsWith('data:image/')) {
          resolve(result);
        } else {
          console.warn('Conteúdo retornado não é uma imagem válida');
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatDataExtenso(data: ContratoData): string {
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const now = new Date();
  const cidade = data.cidadeFranquia || '(cidade)';
  return `${cidade}, ${now.getDate()} de ${meses[now.getMonth()]} de ${now.getFullYear()}.`;
}

// --- Bold-aware rendering ---

interface TextSegment {
  text: string;
  bold: boolean;
}

function parseSegments(html: string): TextSegment[] {
  // Decode HTML entities first
  const decoded = html
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');

  const segments: TextSegment[] = [];
  // Split by <strong>, </strong>, <b>, </b> keeping delimiters
  const parts = decoded.split(/(<\/?(?:strong|b)>)/gi);
  let isBold = false;

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === '<strong>' || lower === '<b>') {
      isBold = true;
      continue;
    }
    if (lower === '</strong>' || lower === '</b>') {
      isBold = false;
      continue;
    }
    // Strip any remaining HTML tags — replace with space to avoid gluing words
    const clean = part.replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
    if (clean.length > 0) {
      segments.push({ text: clean, bold: isBold });
    }
  }
  return segments;
}

function renderSegmentsOnDoc(
  doc: jsPDF,
  segments: TextSegment[],
  startX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  let x = startX;
  let y = startY;

  for (const seg of segments) {
    doc.setFont('helvetica', seg.bold ? 'bold' : 'normal');
    // Word-wrap: split into words
    const words = seg.text.split(/( +)/); // keep spaces as separate items
    for (const word of words) {
      if (word.length === 0) continue;
      const w = doc.getTextWidth(word);
      // Check if we need to wrap
      if (x + w > startX + maxWidth && x > startX) {
        x = startX;
        y += lineHeight;
      }
      doc.text(word, x, y);
      x += w;
    }
  }
  // Reset to normal
  doc.setFont('helvetica', 'normal');
  return y;
}

// --- Main export ---

export async function generateContratoPdf(data: ContratoData) {
  const doc = new jsPDF();
  let timbradoImg: string | null = null;

  if (data.papelTimbradoUrl) {
    timbradoImg = await loadImageAsBase64(data.papelTimbradoUrl);
  }

  const addTimbrado = () => {
    if (timbradoImg) {
      try {
        doc.addImage(timbradoImg, 'PNG', 0, 0, 210, 297);
      } catch (e) {
        console.warn('Erro ao adicionar timbrado na página:', e);
      }
    }
    return SUBSEQUENT_PAGE_Y;
  };

  let y = FIRST_PAGE_Y;
  if (timbradoImg) {
    try {
      doc.addImage(timbradoImg, 'PNG', 0, 0, 210, 297);
    } catch (e) {
      console.warn('Erro ao adicionar timbrado na primeira página:', e);
    }
  }

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS FIVE', 105, y, { align: 'center' });
  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  // Template content with bold support
  if (data.templateConteudo) {
    const rawContent = replacePlaceholders(data.templateConteudo, data);

    const blockRegex = /<(p|h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi;
    const blocks: { html: string }[] = [];
    let match;

    while ((match = blockRegex.exec(rawContent)) !== null) {
      blocks.push({ html: match[2] });
    }

    // Fallback for plain text
    if (blocks.length === 0) {
      const plain = rawContent.replace(/<[^>]+>/g, '');
      plain.split('\n').forEach(line => blocks.push({ html: line }));
    }

    for (const block of blocks) {
      // Check if block is empty (empty paragraph = spacing)
      const stripped = block.html.replace(/<br\s*\/?>/gi, '').replace(/<[^>]+>/g, '').trim();
      if (stripped === '') {
        y += 6;
        continue;
      }

      // Handle <br> as line breaks within the block
      const subLines = block.html.split(/<br\s*\/?>/gi);

      for (const sub of subLines) {
        const subStripped = sub.replace(/<[^>]+>/g, '').trim();
        if (subStripped === '') { y += 4; continue; }

        const segments = parseSegments(sub);

        // We need word-wrapping across segments. Build a flat word list with bold info.
        const flatWords: { word: string; bold: boolean }[] = [];
        for (let si = 0; si < segments.length; si++) {
          const seg = segments[si];
          // Add space between consecutive segments if needed
          if (si > 0 && flatWords.length > 0) {
            const lastWord = flatWords[flatWords.length - 1].word;
            if (!lastWord.endsWith(' ') && !seg.text.startsWith(' ')) {
              flatWords.push({ word: ' ', bold: false });
            }
          }
          const words = seg.text.split(/( +)/);
          for (const w of words) {
            if (w.length > 0) flatWords.push({ word: w, bold: seg.bold });
          }
        }

        // Render word by word with wrapping
        let x = MARGIN_LEFT;
        for (const fw of flatWords) {
          doc.setFont('helvetica', fw.bold ? 'bold' : 'normal');
          const wWidth = doc.getTextWidth(fw.word);
          if (x + wWidth > MARGIN_LEFT + TEXT_WIDTH && x > MARGIN_LEFT) {
            x = MARGIN_LEFT;
            y += LINE_HEIGHT;
          }
          if (y > PAGE_BOTTOM) { doc.addPage(); y = addTimbrado(); }
          doc.text(fw.word, x, y);
          x += wWidth;
        }
        y += LINE_HEIGHT;
      }
      // Small gap between paragraphs
      y += 2;
    }
  }

  // Clausulas
  if (!data.templateConteudo && data.clausulas && data.clausulas.length > 0) {
    y += 8;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    if (y > PAGE_BOTTOM - 10) { doc.addPage(); y = addTimbrado(); }
    doc.text('Cláusulas', MARGIN_LEFT, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    data.clausulas.forEach((clausula, i) => {
      const text = replacePlaceholders(`Cláusula ${i + 1}ª - ${clausula}`, data);
      const lines = doc.splitTextToSize(text, TEXT_WIDTH);
      for (const line of lines) {
        if (y > PAGE_BOTTOM) { doc.addPage(); y = addTimbrado(); }
        doc.text(line, MARGIN_LEFT, y);
        y += LINE_HEIGHT;
      }
      y += 3;
    });
  }

  // Date
  y += 10;
  if (y > PAGE_BOTTOM - 20) { doc.addPage(); y = addTimbrado() + 20; }
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const dataExtenso = formatDataExtenso(data);
  doc.text(dataExtenso, 105, y, { align: 'center' });

  // Signatures
  y += 20;
  if (y > PAGE_BOTTOM - 30) { doc.addPage(); y = addTimbrado() + 20; }

  const leftX = MARGIN_LEFT;
  const rightX = 115;
  const lineWidth = 70;

  const contratanteNome = data.responsavelNome
    ? data.responsavelNome
    : data.nomeAluno;
  const contratanteCpf = data.responsavelCpf
    ? data.responsavelCpf
    : data.cpfAluno;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  // Left: Contratante
  doc.line(leftX, y, leftX + lineWidth, y);
  doc.text(contratanteNome || '(Nome do Contratante)', leftX, y + 5);
  doc.text(`CPF: ${contratanteCpf || 'XXX.XXX.XXX-XX'}`, leftX, y + 10);

  // Right: Escola
  doc.line(rightX, y, rightX + lineWidth, y);
  doc.text(data.razaoSocial || '(Razão Social)', rightX, y + 5);
  doc.text(`CNPJ: ${data.cnpj || 'XX.XXX.XXX/XXXX-XX'}`, rightX, y + 10);

  // Witnesses
  y += 25;
  if (y > PAGE_BOTTOM - 10) { doc.addPage(); y = addTimbrado() + 20; }

  doc.line(leftX, y, leftX + lineWidth, y);
  doc.text('Testemunha 1', leftX, y + 5);
  if (data.testemunha1Nome) {
    doc.text(data.testemunha1Nome, leftX, y + 10);
    doc.text(`CPF: ${data.testemunha1Cpf || '-'}`, leftX, y + 15);
  }

  doc.line(rightX, y, rightX + lineWidth, y);
  doc.text('Testemunha 2', rightX, y + 5);
  if (data.testemunha2Nome) {
    doc.text(data.testemunha2Nome, rightX, y + 10);
    doc.text(`CPF: ${data.testemunha2Cpf || '-'}`, rightX, y + 15);
  }

  doc.save(`contrato_${data.nomeAluno.replace(/\s+/g, '_')}.pdf`);
}
