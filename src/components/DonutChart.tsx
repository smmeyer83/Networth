import type { CategoryMeta } from '../lib/categories.ts';
import { formatPercent, formatUSDFromCents } from '../lib/format.ts';

export interface Slice extends CategoryMeta {
  cents: number;
}

export function DonutChart({ slices, totalCents }: { slices: Slice[]; totalCents: number }) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const gapFraction = slices.length > 1 ? 0.012 : 0;
  const legend = slices
    .map((slice) => `${slice.label} ${formatPercent((slice.cents / totalCents) * 100, 1)}`)
    .join(', ');
  const arcs = slices.map((slice, index) => {
    const fraction = slice.cents / totalCents;
    const gap = Math.min(gapFraction, fraction * 0.35);
    const shown = Math.max(fraction - gap, 0);
    const preceding = slices
      .slice(0, index)
      .reduce((sum, earlier) => sum + earlier.cents / totalCents, 0);
    return {
      slice,
      dash: shown * circumference,
      rest: circumference - shown * circumference,
      offset: preceding * circumference,
    };
  });

  return (
    <div>
      <svg viewBox="0 0 200 200" className="mx-auto h-52 w-52" role="img" aria-label={`Assets by category: ${legend}`}>
        <title>{`Assets by category: ${legend}`}</title>
        <g transform="rotate(-90 100 100)">
          <circle cx="100" cy="100" r={radius} fill="none" stroke="#2a303b" strokeWidth="18" />
          {arcs.map(({ slice, dash, rest, offset }) => (
            <circle
              key={slice.id}
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${rest}`}
              strokeDashoffset={-offset}
            />
          ))}
        </g>
        <text
          x="100"
          y="94"
          textAnchor="middle"
          fill="#f4f0e6"
          fontFamily="Newsreader Variable, Georgia, serif"
          fontSize="16"
        >
          Assets
        </text>
        <text
          x="100"
          y="116"
          textAnchor="middle"
          fill="#b1ab9f"
          fontFamily="Outfit Variable, sans-serif"
          fontSize="12"
        >
          {formatUSDFromCents(totalCents, 0)}
        </text>
      </svg>
      <ul className="mt-2 divide-y divide-line">
        {slices.map((slice) => (
          <li key={slice.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" aria-hidden="true">
                <svg viewBox="0 0 8 8" className="size-2">
                  <circle cx="4" cy="4" r="4" fill={slice.color} />
                </svg>
              </span>
              <span className="truncate text-cream">{slice.label}</span>
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="text-cream">{formatUSDFromCents(slice.cents, 0)}</span>
              <span className="ml-2 text-faint">
                {formatPercent((slice.cents / totalCents) * 100, 1)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
