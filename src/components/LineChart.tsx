import { formatShortDate, formatUSDFromCents } from '../lib/format.ts';
import type { HistoryPoint } from '../lib/schema.ts';

const WIDTH = 320;
const HEIGHT = 156;
const PAD_LEFT = 2;
const PAD_RIGHT = 2;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;

export function LineChart({ points }: { points: HistoryPoint[] }) {
  const values = points.map((point) => point.netWorthCents);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.05, 100);
    min -= pad;
    max += pad;
  } else {
    const pad = (max - min) * 0.18;
    min -= pad;
    max += pad;
  }

  const innerWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? PAD_LEFT + innerWidth / 2
        : PAD_LEFT + (index / (points.length - 1)) * innerWidth;
    const y = PAD_TOP + ((max - point.netWorthCents) / (max - min)) * innerHeight;
    return { ...point, x, y };
  });

  const line = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
  const baseline = PAD_TOP + innerHeight;
  const first = coords[0];
  const last = coords[coords.length - 1];
  const area =
    coords.length > 1
      ? `${line} L${last.x.toFixed(2)} ${baseline.toFixed(2)} L${first.x.toFixed(2)} ${baseline.toFixed(2)} Z`
      : '';
  const labelAbove = last.y > PAD_TOP + 26;
  const middle = coords.length >= 5 ? coords[Math.floor((coords.length - 1) / 2)] : null;
  const summary = `Net worth from ${formatUSDFromCents(first.netWorthCents, 0)} on ${first.date} to ${formatUSDFromCents(last.netWorthCents, 0)} on ${last.date}.`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 h-auto w-full"
        role="img"
        aria-label={summary}
      >
        <title>{summary}</title>
        <defs>
          <linearGradient id="history-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e4c48a" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#e4c48a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((step) => {
          const y = PAD_TOP + innerHeight * step;
          return (
            <line
              key={step}
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={y}
              y2={y}
              stroke="#2a303b"
              strokeWidth="1"
            />
          );
        })}
        {area ? <path d={area} fill="url(#history-fill)" /> : null}
        {coords.length > 1 ? (
          <path
            d={line}
            fill="none"
            stroke="#e4c48a"
            strokeWidth="2.25"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {coords.map((point) => (
          <circle key={point.date} cx={point.x} cy={point.y} r={point === last ? 3.5 : 2.2} fill="#e4c48a" />
        ))}
        <text
          x={last.x}
          y={labelAbove ? last.y - 8 : last.y + 14}
          textAnchor={last.x > WIDTH - 70 ? 'end' : 'start'}
          fill="#f4f0e6"
          fontSize="11"
          fontFamily="Outfit Variable, sans-serif"
        >
          {formatUSDFromCents(last.netWorthCents, 0)}
        </text>
        <text
          x={first.x}
          y={HEIGHT - 6}
          textAnchor="start"
          fill="#8a8478"
          fontSize="11"
          fontFamily="Outfit Variable, sans-serif"
        >
          {formatShortDate(first.date)}
        </text>
        {middle ? (
          <text
            x={middle.x}
            y={HEIGHT - 6}
            textAnchor="middle"
            fill="#8a8478"
            fontSize="11"
            fontFamily="Outfit Variable, sans-serif"
          >
            {formatShortDate(middle.date)}
          </text>
        ) : null}
        {last !== first ? (
          <text
            x={last.x}
            y={HEIGHT - 6}
            textAnchor="end"
            fill="#8a8478"
            fontSize="11"
            fontFamily="Outfit Variable, sans-serif"
          >
            {formatShortDate(last.date)}
          </text>
        ) : null}
      </svg>
      <table className="sr-only">
        <caption>Net worth history</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Net worth</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.date}>
              <td>{point.date}</td>
              <td>{formatUSDFromCents(point.netWorthCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
