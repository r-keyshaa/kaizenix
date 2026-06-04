export type JakartaDateParts = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
};

export function getJakartaNow(): Date {
  return new Date();
}

export function getJakartaDateParts(date: Date): JakartaDateParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const yearStr = parts.find((p) => p.type === 'year')?.value;
  const monthStr = parts.find((p) => p.type === 'month')?.value;
  const dayStr = parts.find((p) => p.type === 'day')?.value;

  const year = yearStr ? Number(yearStr) : NaN;
  const month = monthStr ? Number(monthStr) : NaN;
  const day = dayStr ? Number(dayStr) : NaN;

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new Error('Failed to compute Asia/Jakarta date parts');
  }

  return { year, month, day };
}

export function toJakartaISODate(date: Date): string {
  const { year, month, day } = getJakartaDateParts(date);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function addDaysToJakartaDate(isoDate: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) throw new Error('Invalid ISO date');
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);

  // Create a Date object in UTC from the components, then shift, then re-format for Jakarta.
  // This avoids DST ambiguity in local conversions because we always re-format in Asia/Jakarta.
  const utcMillis = Date.UTC(year, month - 1, day);
  const shifted = new Date(utcMillis + deltaDays * 24 * 60 * 60 * 1000);
  return toJakartaISODate(shifted);
}

export function getJakartaTodayISO(): string {
  return toJakartaISODate(getJakartaNow());
}

export function getJakartaYesterdayISO(): string {
  const today = getJakartaTodayISO();
  return addDaysToJakartaDate(today, -1);
}

export function getPastDaysJakartaISO(countDays: number, endIsoDate: string): string[] {
  if (!Number.isInteger(countDays) || countDays <= 0) {
    throw new Error('countDays must be a positive integer');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endIsoDate)) {
    throw new Error('endIsoDate must be YYYY-MM-DD');
  }

  const result: string[] = [];
  for (let i = countDays - 1; i >= 0; i -= 1) {
    result.push(addDaysToJakartaDate(endIsoDate, -i));
  }
  return result;
}
