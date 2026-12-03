const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parts(iso: string): [number, number, number] {
  const [year, month, day] = iso.split('-').map(Number);
  return [year, month, day];
}

export function formatLongDate(iso: string): string {
  const [year, month, day] = parts(iso);
  return `${MONTHS_LONG[month - 1]} ${day}, ${year}`;
}

export function formatShortDate(iso: string): string {
  const [year, month] = parts(iso);
  return `${MONTHS[month - 1]} ’${String(year).slice(2)}`;
}

export function formatNumberFromCents(cents: number, digits = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: 'never',
  }).format(Math.abs(cents) / 100);
}

export function formatUSDFromCents(cents: number, digits = 2): string {
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(cents / 100);
  return formatted;
}

export function formatPercent(value: number, digits = 1): string {
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)}%`;
}

export function formatApr(apr: number): string {
  return `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(apr)}% APR`;
}

export function sharePercent(partCents: number, totalCents: number): number | null {
  if (totalCents === 0) return null;
  return (partCents / totalCents) * 100;
}
