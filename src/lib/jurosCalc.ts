/**
 * Cálculo de juros e multa por atraso, com base na configuração da escola.
 * - multa: percentual fixo único aplicado ao valor original.
 * - juros: ao mês, proporcional aos dias de atraso (juros simples).
 * - dias_carencia: dias após o vencimento sem cobrança.
 */
export interface ConfigJuros {
  ativo: boolean;
  multa_percent: number;
  juros_mensal_percent: number;
  dias_carencia: number;
}

export interface ResultadoJuros {
  diasAtraso: number;
  multa: number;
  juros: number;
  valorAtualizado: number;
}

export function calcularJurosAtraso(
  valorOriginal: number,
  dataVencimento: string, // 'yyyy-mm-dd'
  config: ConfigJuros | null | undefined,
  hoje: Date = new Date()
): ResultadoJuros {
  const zero: ResultadoJuros = {
    diasAtraso: 0,
    multa: 0,
    juros: 0,
    valorAtualizado: valorOriginal,
  };

  if (!config?.ativo) return zero;
  if (!valorOriginal || valorOriginal <= 0) return zero;
  if (!dataVencimento) return zero;

  const venc = new Date(dataVencimento + 'T12:00:00');
  const today = new Date(hoje);
  // normalizar para meio-dia para evitar DST/timezone glitches
  today.setHours(12, 0, 0, 0);

  const msPorDia = 1000 * 60 * 60 * 24;
  const diasAtraso = Math.floor((today.getTime() - venc.getTime()) / msPorDia);

  if (diasAtraso <= (config.dias_carencia || 0)) return { ...zero, diasAtraso: Math.max(0, diasAtraso) };

  const diasAtrasoEfetivo = diasAtraso; // após carência, considera dias completos
  const multa = valorOriginal * (Number(config.multa_percent) || 0) / 100;
  const juros = valorOriginal * ((Number(config.juros_mensal_percent) || 0) / 100) * (diasAtrasoEfetivo / 30);

  // Arredonda para 2 casas
  const round = (n: number) => Math.round(n * 100) / 100;
  const multaR = round(multa);
  const jurosR = round(juros);
  const valorAtualizado = round(valorOriginal + multaR + jurosR);

  return {
    diasAtraso: diasAtrasoEfetivo,
    multa: multaR,
    juros: jurosR,
    valorAtualizado,
  };
}
