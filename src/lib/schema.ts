import {
  ASSET_CATEGORIES,
  LIABILITY_CATEGORIES,
  type AssetCategory,
  type LiabilityCategory,
} from './categories.ts';

export class SchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaError';
  }
}

export interface AssetAccount {
  category: AssetCategory;
  name: string;
  institution?: string;
  last4?: string;
  balanceCents: number;
  note?: string;
}

export interface LiabilityAccount {
  category: LiabilityCategory;
  name: string;
  institution?: string;
  last4?: string;
  balanceCents: number;
  apr?: number;
  minimumPaymentCents?: number;
  note?: string;
}

export interface HistoryPoint {
  date: string;
  netWorthCents: number;
}

export interface Snapshot {
  asOf: string;
  notes: string;
  assets: AssetAccount[];
  liabilities: LiabilityAccount[];
  history: HistoryPoint[];
  totals: {
    assetsCents: number;
    liabilitiesCents: number;
    netWorthCents: number;
  };
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const ASSET_ALIASES: Record<string, AssetCategory> = {
  cash: 'cash',
  bank: 'cash',
  checking: 'cash',
  savings: 'cash',
  'cash bank': 'cash',
  'cash and bank': 'cash',
  brokerage: 'brokerage',
  taxable: 'brokerage',
  retirement: 'retirement',
  '401k': 'retirement',
  '401 k': 'retirement',
  ira: 'retirement',
  roth: 'retirement',
  crypto: 'crypto',
  cryptocurrency: 'crypto',
  'real estate': 'real_estate',
  property: 'real_estate',
  vehicle: 'vehicle',
  vehicles: 'vehicle',
  car: 'vehicle',
  business: 'business',
  'business equity': 'business',
  equity: 'business',
  other: 'other',
};

const LIABILITY_ALIASES: Record<string, LiabilityCategory> = {
  'credit card': 'credit_card',
  'credit cards': 'credit_card',
  card: 'credit_card',
  cards: 'credit_card',
  loan: 'loan',
  loans: 'loan',
  'auto loan': 'loan',
  'student loan': 'loan',
  mortgage: 'mortgage',
  mortgages: 'mortgage',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function assertDate(value: unknown, label: string): string {
  if (typeof value !== 'string' || !DATE.test(value)) {
    throw new SchemaError(`${label} must be a YYYY-MM-DD date.`);
  }
  const match = DATE.exec(value);
  if (!match) throw new SchemaError(`${label} must be a YYYY-MM-DD date.`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new SchemaError(`${label} is not a real calendar date.`);
  }
  return value;
}

function dollarsToCents(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new SchemaError(`${label} needs a balance in US dollars.`);
  }
  return Math.round(value * 100);
}

function optionalText(value: unknown, label: string): string | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'string') throw new SchemaError(`${label} must be text.`);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function optionalLast4(value: unknown, label: string): string | undefined {
  if (value == null || value === '') return undefined;
  const raw = typeof value === 'number' && Number.isInteger(value) ? String(value) : value;
  if (typeof raw !== 'string' || !/^\d{2,4}$/.test(raw)) {
    throw new SchemaError(`${label} must be 2 to 4 digits. Use a string so leading zeros survive.`);
  }
  return raw;
}

function optionalApr(value: unknown, label: string): number | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new SchemaError(`${label} must be an APR from 0 to 100. 6.25 means 6.25%, not 0.0625.`);
  }
  return value;
}

function optionalPayment(value: unknown, label: string): number | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new SchemaError(`${label} must be a minimum payment in US dollars.`);
  }
  return Math.round(value * 100);
}

function accountLabel(kind: string, index: number, name: string | undefined): string {
  const position = `${kind} ${index + 1}`;
  return name ? `${position} (${name})` : position;
}

export function parseSnapshot(input: unknown): Snapshot {
  if (!isRecord(input)) {
    throw new SchemaError('The snapshot must be a JSON object.');
  }
  const asOf = assertDate(input.asOf, 'asOf');
  if (input.notes != null && typeof input.notes !== 'string') {
    throw new SchemaError('notes must be text.');
  }
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  if (!Array.isArray(input.assets)) throw new SchemaError('assets must be an array.');
  if (!Array.isArray(input.liabilities)) throw new SchemaError('liabilities must be an array.');
  if (input.history != null && !Array.isArray(input.history)) {
    throw new SchemaError('history must be an array of { date, netWorth }.');
  }

  const assetIds = ASSET_CATEGORIES.map((category) => category.id).join(', ');
  const liabilityIds = LIABILITY_CATEGORIES.map((category) => category.id).join(', ');

  const assets = input.assets.map((entry, index) => {
    if (!isRecord(entry)) throw new SchemaError(`Asset ${index + 1} must be an object.`);
    const name = optionalText(entry.name, `Asset ${index + 1} name`);
    const label = accountLabel('Asset', index, name);
    if (!name) throw new SchemaError(`${label} needs a name.`);
    if (typeof entry.category !== 'string') {
      throw new SchemaError(`${label} needs a category. Use ${assetIds}.`);
    }
    const category = ASSET_ALIASES[normalizeLabel(entry.category)];
    if (!category) {
      throw new SchemaError(
        `${label} has an unknown category “${entry.category}”. Use ${assetIds}.`,
      );
    }
    return {
      category,
      name,
      institution: optionalText(entry.institution, `${label} institution`),
      last4: optionalLast4(entry.last4, `${label} last4`),
      balanceCents: dollarsToCents(entry.balance, label),
      note: optionalText(entry.note, `${label} note`),
    } satisfies AssetAccount;
  });

  const liabilities = input.liabilities.map((entry, index) => {
    if (!isRecord(entry)) throw new SchemaError(`Liability ${index + 1} must be an object.`);
    const name = optionalText(entry.name, `Liability ${index + 1} name`);
    const label = accountLabel('Liability', index, name);
    if (!name) throw new SchemaError(`${label} needs a name.`);
    if (typeof entry.category !== 'string') {
      throw new SchemaError(`${label} needs a category. Use ${liabilityIds}.`);
    }
    const category = LIABILITY_ALIASES[normalizeLabel(entry.category)];
    if (!category) {
      throw new SchemaError(
        `${label} has an unknown category “${entry.category}”. Use ${liabilityIds}.`,
      );
    }
    return {
      category,
      name,
      institution: optionalText(entry.institution, `${label} institution`),
      last4: optionalLast4(entry.last4, `${label} last4`),
      balanceCents: dollarsToCents(entry.balance, label),
      apr: optionalApr(entry.apr, `${label} apr`),
      minimumPaymentCents: optionalPayment(entry.minimumPayment, `${label} minimumPayment`),
      note: optionalText(entry.note, `${label} note`),
    } satisfies LiabilityAccount;
  });

  const history = (Array.isArray(input.history) ? input.history : []).map((entry, index) => {
    if (!isRecord(entry)) throw new SchemaError(`History point ${index + 1} must be an object.`);
    const label = `History point ${index + 1}`;
    if (typeof entry.netWorth !== 'number' || !Number.isFinite(entry.netWorth)) {
      throw new SchemaError(`${label} needs a netWorth number in US dollars.`);
    }
    return {
      date: assertDate(entry.date, label),
      netWorthCents: Math.round(entry.netWorth * 100),
    } satisfies HistoryPoint;
  });
  history.sort((a, b) => a.date.localeCompare(b.date));

  const assetsCents = assets.reduce((sum, account) => sum + account.balanceCents, 0);
  const liabilitiesCents = liabilities.reduce((sum, account) => sum + account.balanceCents, 0);

  return {
    asOf,
    notes,
    assets,
    liabilities,
    history,
    totals: {
      assetsCents,
      liabilitiesCents,
      netWorthCents: assetsCents - liabilitiesCents,
    },
  };
}
