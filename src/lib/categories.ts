export const ASSET_CATEGORIES = [
  { id: 'cash', label: 'Cash & bank', color: '#8eb4d4' },
  { id: 'brokerage', label: 'Brokerage', color: '#e4c48a' },
  { id: 'retirement', label: 'Retirement', color: '#9dccb2' },
  { id: 'crypto', label: 'Crypto', color: '#c4b6e4' },
  { id: 'real_estate', label: 'Real estate', color: '#e0b39a' },
  { id: 'vehicle', label: 'Vehicles', color: '#a9b4c4' },
  { id: 'business', label: 'Business equity', color: '#e6c27a' },
  { id: 'other', label: 'Other', color: '#b1ab9f' },
] as const;

export const LIABILITY_CATEGORIES = [
  { id: 'credit_card', label: 'Credit cards', color: '#e7a598' },
  { id: 'loan', label: 'Loans', color: '#e0b39a' },
  { id: 'mortgage', label: 'Mortgages', color: '#c4b6e4' },
] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number]['id'];
export type LiabilityCategory = (typeof LIABILITY_CATEGORIES)[number]['id'];

export interface CategoryMeta {
  id: string;
  label: string;
  color: string;
}

export function groupAccounts<T extends { category: string; balanceCents: number }>(
  items: T[],
  categories: readonly CategoryMeta[],
): Array<CategoryMeta & { accounts: T[]; cents: number }> {
  return categories
    .map((category) => {
      const accounts = items.filter((item) => item.category === category.id);
      const cents = accounts.reduce((sum, item) => sum + item.balanceCents, 0);
      return { ...category, accounts, cents };
    })
    .filter((group) => group.accounts.length > 0);
}
