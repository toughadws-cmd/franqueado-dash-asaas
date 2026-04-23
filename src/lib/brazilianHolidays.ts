/**
 * Brazilian National Holidays Calculator
 * Includes fixed holidays and mobile holidays (Easter-based)
 */

interface Holiday {
  date: Date;
  name: string;
}

/**
 * Calculate Easter Sunday using the Meeus/Jones/Butcher algorithm
 */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Get all Brazilian national holidays for a given year
 */
export function getBrazilianHolidays(year: number): Holiday[] {
  const easter = getEasterSunday(year);

  const fixed: Holiday[] = [
    { date: new Date(year, 0, 1), name: 'Ano Novo' },
    { date: new Date(year, 3, 21), name: 'Tiradentes' },
    { date: new Date(year, 4, 1), name: 'Dia do Trabalho' },
    { date: new Date(year, 8, 7), name: 'Independência' },
    { date: new Date(year, 9, 12), name: 'N. Sra. Aparecida' },
    { date: new Date(year, 10, 2), name: 'Finados' },
    { date: new Date(year, 10, 15), name: 'Proclamação da República' },
    { date: new Date(year, 10, 20), name: 'Consciência Negra' },
    { date: new Date(year, 11, 25), name: 'Natal' },
  ];

  const mobile: Holiday[] = [
    { date: addDays(easter, -48), name: 'Carnaval (segunda)' },
    { date: addDays(easter, -47), name: 'Carnaval (terça)' },
    { date: addDays(easter, -2), name: 'Sexta-feira Santa' },
    { date: easter, name: 'Páscoa' },
    { date: addDays(easter, 60), name: 'Corpus Christi' },
  ];

  return [...fixed, ...mobile].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Check if a specific date is a Brazilian national holiday
 */
export function isHoliday(date: Date): { holiday: boolean; name?: string } {
  const holidays = getBrazilianHolidays(date.getFullYear());
  const match = holidays.find(
    h => h.date.getFullYear() === date.getFullYear() &&
         h.date.getMonth() === date.getMonth() &&
         h.date.getDate() === date.getDate()
  );
  return match ? { holiday: true, name: match.name } : { holiday: false };
}

/**
 * Find the next non-holiday occurrence of the same weekday
 */
export function getNextNonHolidayWeekday(date: Date, bloqueios: EscolaBloqueio[] = []): Date {
  let next = new Date(date);
  next.setDate(next.getDate() + 7);
  while (isHoliday(next).holiday || isBlockedDate(next, bloqueios).blocked) {
    next.setDate(next.getDate() + 7);
  }
  return next;
}

export interface EscolaBloqueio {
  id: string;
  escola_id: string;
  data_inicio: string;
  data_fim: string;
  tipo: string;
  nome: string;
  created_by: string | null;
  created_at: string;
}

/**
 * Check if a specific date falls within a school block (municipal holiday or vacation)
 */
export function isBlockedDate(date: Date, bloqueios: EscolaBloqueio[]): { blocked: boolean; name?: string } {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const match = bloqueios.find(b => {
    const [sy, sm, sd] = b.data_inicio.split('-').map(Number);
    const [ey, em, ed] = b.data_fim.split('-').map(Number);
    const start = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);
    return target >= start && target <= end;
  });
  return match ? { blocked: true, name: match.nome } : { blocked: false };
}
