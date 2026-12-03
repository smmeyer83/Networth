import { useState, type ReactNode } from 'react';
import {
  ASSET_CATEGORIES,
  LIABILITY_CATEGORIES,
  groupAccounts,
  type CategoryMeta,
} from '../lib/categories.ts';
import { BACKGROUND_LOCK_MINUTES } from '../lib/constants.ts';
import {
  formatApr,
  formatLongDate,
  formatNumberFromCents,
  formatPercent,
  formatUSDFromCents,
  sharePercent,
} from '../lib/format.ts';
import type { AssetAccount, LiabilityAccount, Snapshot } from '../lib/schema.ts';
import { DonutChart } from './DonutChart.tsx';
import { LineChart } from './LineChart.tsx';
import { Mark } from './Mark.tsx';

function ColorDot({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 8 8" className="size-2 shrink-0" aria-hidden="true">
      <circle cx="4" cy="4" r="4" fill={color} />
    </svg>
  );
}

function heroSize(cents: number): string {
  const length = formatNumberFromCents(cents, 0).length + (cents < 0 ? 1 : 0);
  if (length >= 12) return 'text-[34px]';
  if (length >= 10) return 'text-[42px]';
  return 'text-[52px]';
}

function HeroAmount({ cents }: { cents: number }) {
  const negative = cents < 0;
  return (
    <h1
      className={`flex items-start font-serif leading-none tracking-[-0.035em] text-cream tabular-nums ${heroSize(cents)}`}
      aria-label={`Net worth ${formatUSDFromCents(cents, 2)}`}
    >
      {negative ? <span className="mr-0.5">−</span> : null}
      <span className="mt-[0.18em] mr-0.5 font-sans text-[0.38em] font-medium text-gold">$</span>
      <span>{formatNumberFromCents(cents, 0)}</span>
    </h1>
  );
}

function StatTile({
  label,
  cents,
  dot,
}: {
  label: string;
  cents: number;
  dot: string;
}) {
  return (
    <article className="rounded-2xl border border-line bg-panel px-4 py-3.5">
      <p className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-faint uppercase">
        <ColorDot color={dot} />
        {label}
      </p>
      <p className="mt-2 font-serif text-[26px] leading-none tracking-[-0.03em] text-cream tabular-nums">
        {formatUSDFromCents(cents, 0)}
      </p>
      <p className="mt-1.5 text-[12px] text-faint tabular-nums">{formatUSDFromCents(cents, 2)}</p>
    </article>
  );
}

function accountMeta(institution?: string, last4?: string): string | null {
  if (institution && last4) return `${institution} ····${last4}`;
  if (institution) return institution;
  if (last4) return `····${last4}`;
  return null;
}

function AssetRow({ account }: { account: AssetAccount }) {
  const meta = accountMeta(account.institution, account.last4);
  return (
    <li className="border-t border-line py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] leading-5 text-cream">{account.name}</p>
          {meta ? <p className="mt-0.5 text-[13px] leading-5 text-muted">{meta}</p> : null}
        </div>
        <p className="shrink-0 text-[15px] text-cream tabular-nums">
          {formatUSDFromCents(account.balanceCents)}
        </p>
      </div>
      {account.note ? <p className="mt-1 text-[13px] leading-5 text-faint">{account.note}</p> : null}
    </li>
  );
}

function LiabilityRow({ account }: { account: LiabilityAccount }) {
  const meta = accountMeta(account.institution, account.last4);
  const terms = [
    account.apr != null ? formatApr(account.apr) : null,
    account.minimumPaymentCents != null
      ? `Min ${formatUSDFromCents(account.minimumPaymentCents)}`
      : null,
  ].filter((part): part is string => part !== null);

  return (
    <li className="border-t border-line py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] leading-5 text-cream">{account.name}</p>
          {meta ? <p className="mt-0.5 text-[13px] leading-5 text-muted">{meta}</p> : null}
        </div>
        <p className="shrink-0 text-[15px] text-cream tabular-nums">
          {formatUSDFromCents(account.balanceCents)}
        </p>
      </div>
      {terms.length > 0 ? (
        <p className="mt-1 text-[13px] leading-5 text-faint">{terms.join(' · ')}</p>
      ) : null}
      {account.note ? <p className="mt-1 text-[13px] leading-5 text-faint">{account.note}</p> : null}
    </li>
  );
}

function CategoryGroup<T extends { category: string; balanceCents: number }>({
  group,
  totalCents,
  renderAccount,
}: {
  group: CategoryMeta & { accounts: T[]; cents: number };
  totalCents: number;
  renderAccount: (account: T, index: number) => ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const share = sharePercent(group.cents, totalCents);
  return (
    <section>
      <h3>
        <button
          type="button"
          className="flex w-full items-center gap-2 py-2 text-left"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <ColorDot color={group.color} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium text-cream">{group.label}</span>
            {share != null ? (
              <span className="block text-[12px] text-faint">{formatPercent(share, 1)} of this total</span>
            ) : null}
          </span>
          <span className="text-[14px] text-cream tabular-nums">{formatUSDFromCents(group.cents)}</span>
          <svg
            viewBox="0 0 16 16"
            className={`size-4 shrink-0 text-faint ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path
              d="M4 6.5 8 10.5 12 6.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </h3>
      {open ? <ul>{group.accounts.map(renderAccount)}</ul> : null}
    </section>
  );
}

export function Dashboard({
  snapshot,
  concealed,
  onLock,
}: {
  snapshot: Snapshot;
  concealed: boolean;
  onLock: () => void;
}) {
  const { totals, history } = snapshot;
  const assetGroups = groupAccounts(snapshot.assets, ASSET_CATEGORIES);
  const liabilityGroups = groupAccounts(snapshot.liabilities, LIABILITY_CATEGORIES);
  const positiveAssets = assetGroups.filter((group) => group.cents > 0);
  const positiveTotal = positiveAssets.reduce((sum, group) => sum + group.cents, 0);
  const first = history[0];
  const last = history[history.length - 1];
  const delta = history.length > 1 && first && last ? last.netWorthCents - first.netWorthCents : null;
  const deltaPercent =
    delta != null && first && first.netWorthCents !== 0
      ? (delta / Math.abs(first.netWorthCents)) * 100
      : null;

  return (
    <>
      <div
        className="session-cover fixed inset-0 z-50 flex-col items-center justify-center bg-ink px-8 text-center"
        aria-hidden={concealed ? undefined : true}
      >
        <Mark />
        <p className="mt-5 font-serif text-[36px] leading-none text-cream">Net Worth</p>
        <p className="mt-3 max-w-[26ch] text-[14px] leading-6 text-muted">
          Hidden while you’re away. Come back within {BACKGROUND_LOCK_MINUTES} minutes to continue,
          or it locks.
        </p>
      </div>
      <main
        className="sensitive mx-auto min-h-dvh w-full max-w-[440px] px-5 pb-[calc(env(safe-area-inset-bottom)+28px)]"
        aria-hidden={concealed}
        inert={concealed}
      >
        <header className="sticky top-0 z-20 -mx-5 mb-6 border-b border-line bg-ink/90 px-5 pt-[calc(env(safe-area-inset-top)+10px)] pb-3 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-[0.16em] text-gold uppercase">Net worth</p>
              <p className="mt-1 text-[13px] text-muted">As of {formatLongDate(snapshot.asOf)}</p>
            </div>
            <button
              type="button"
              onClick={onLock}
              className="h-10 rounded-full border border-line px-4 text-[13px] font-medium text-cream"
            >
              Lock
            </button>
          </div>
        </header>

        <HeroAmount cents={totals.netWorthCents} />
        <p className="mt-2 text-[13px] text-faint tabular-nums">
          {formatUSDFromCents(totals.netWorthCents, 2)} to the cent
        </p>
        {delta != null && first ? (
          <p className={`mt-3 text-[14px] leading-6 ${delta >= 0 ? 'text-sage' : 'text-coral'}`}>
            {delta > 0 ? 'Up' : delta < 0 ? 'Down' : 'Unchanged'}{' '}
            {formatUSDFromCents(Math.abs(delta), 0)}
            {deltaPercent != null ? ` · ${formatPercent(Math.abs(deltaPercent), 1)}` : ''} since{' '}
            {formatLongDate(first.date)}
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <StatTile label="Assets" cents={totals.assetsCents} dot="#9dccb2" />
          <StatTile label="Liabilities" cents={totals.liabilitiesCents} dot="#e7a598" />
        </div>

        <section className="mt-6 rounded-3xl border border-line bg-panel px-4 pt-4 pb-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-medium text-cream">History</h2>
            <p className="text-[12px] text-faint">
              {history.length === 0
                ? 'No points'
                : `${history.length} point${history.length === 1 ? '' : 's'}`}
            </p>
          </div>
          {history.length > 0 ? (
            <LineChart points={history} />
          ) : (
            <p className="py-6 text-[14px] leading-6 text-muted">
              No history in this snapshot. Add a history array of date and net worth to draw the line.
            </p>
          )}
        </section>

        <section className="mt-4 rounded-3xl border border-line bg-panel px-4 py-4">
          <h2 className="text-[15px] font-medium text-cream">Allocation</h2>
          <p className="mt-1 text-[12px] leading-5 text-faint">Positive asset balances by category.</p>
          {positiveTotal > 0 ? (
            <div className="mt-2">
              <DonutChart slices={positiveAssets} totalCents={positiveTotal} />
            </div>
          ) : (
            <p className="py-6 text-[14px] leading-6 text-muted">No positive asset balances to chart.</p>
          )}
        </section>

        <section className="mt-8">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-[11px] font-medium tracking-[0.16em] text-faint uppercase">Assets</h2>
            <p className="text-[13px] text-muted tabular-nums">{formatUSDFromCents(totals.assetsCents)}</p>
          </div>
          {assetGroups.length === 0 ? (
            <p className="text-[14px] text-muted">No asset accounts in this snapshot.</p>
          ) : (
            <div className="divide-y divide-line">
              {assetGroups.map((group) => (
                <CategoryGroup
                  key={group.id}
                  group={group}
                  totalCents={totals.assetsCents}
                  renderAccount={(account, index) => (
                    <AssetRow key={`${group.id}-${index}`} account={account} />
                  )}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mt-8">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-[11px] font-medium tracking-[0.16em] text-faint uppercase">
              Liabilities
            </h2>
            <p className="text-[13px] text-muted tabular-nums">
              {formatUSDFromCents(totals.liabilitiesCents)}
            </p>
          </div>
          {liabilityGroups.length === 0 ? (
            <p className="text-[14px] text-muted">No liabilities in this snapshot.</p>
          ) : (
            <div className="divide-y divide-line">
              {liabilityGroups.map((group) => (
                <CategoryGroup
                  key={group.id}
                  group={group}
                  totalCents={totals.liabilitiesCents}
                  renderAccount={(account, index) => (
                    <LiabilityRow key={`${group.id}-${index}`} account={account} />
                  )}
                />
              ))}
            </div>
          )}
        </section>

        {snapshot.notes ? (
          <section className="mt-8">
            <h2 className="text-[11px] font-medium tracking-[0.16em] text-faint uppercase">Notes</h2>
            <p className="mt-2 text-[15px] leading-6 whitespace-pre-wrap text-muted">{snapshot.notes}</p>
          </section>
        ) : null}

        <p className="mt-8 text-[12px] leading-5 text-faint">
          These figures stay in memory for this session. Lock, or leave for {BACKGROUND_LOCK_MINUTES}{' '}
          minutes, and they are discarded. The app does not send your passphrase or balances anywhere.
        </p>
      </main>
    </>
  );
}
