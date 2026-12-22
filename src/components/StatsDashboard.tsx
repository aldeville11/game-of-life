import { useId } from 'react';
import type { GridDimensions, SimulationStats, ThemeId } from '../types/life.ts';
import { THEMES } from '../types/life.ts';

interface StatsDashboardProps {
  stats: SimulationStats;
  dimensions: GridDimensions;
  isRunning: boolean;
  speedFps: number;
  themeId: ThemeId;
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function PopulationSparkline({
  history,
  color,
}: {
  history: ReadonlyArray<number>;
  color: string;
}) {
  const gradId = useId();
  const width = 96;
  const height = 22;
  const pad = 2;

  if (history.length === 0) return null;

  let min = history[0];
  let max = history[0];
  for (let i = 1; i < history.length; i++) {
    if (history[i] < min) min = history[i];
    if (history[i] > max) max = history[i];
  }

  const span = Math.max(1, max - min);
  const count = history.length;
  const points =
    count === 1
      ? [
          { x: 0, y: height / 2 },
          { x: width, y: height / 2 },
        ]
      : history.map((val, idx) => {
          const x = (idx / (count - 1)) * width;
          const norm = (val - min) / span;
          const y = height - pad - norm * (height - pad * 2);
          return { x, y };
        });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const last = points[points.length - 1];

  return (
    <svg
      id="stat-pop-sparkline"
      viewBox={`0 0 ${width} ${height}`}
      className="h-[22px] w-[72px] shrink-0 overflow-visible sm:w-[82px]"
      role="img"
      aria-label={`Population trend: min ${formatNumber(min)}, peak ${formatNumber(max)}`}
    >
      <title>{`Last ${count} samples — min ${formatNumber(min)}, peak ${formatNumber(max)}`}</title>
      <defs>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2" fill={color} />
    </svg>
  );
}

export function StatsDashboard({
  stats,
  dimensions,
  isRunning,
  speedFps,
  themeId,
}: StatsDashboardProps) {
  const theme = THEMES[themeId];
  const totalCells = dimensions.cols * dimensions.rows;
  const densityPct = (stats.density * 100).toFixed(1);
  const targetMs = (1000 / Math.max(1, speedFps)).toFixed(1);
  const tickDisplay = stats.tickMs > 0 ? stats.tickMs.toFixed(2) : '0.00';

  return (
    <section
      aria-label="Simulation telemetry"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-800/90 bg-slate-800/70 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)_minmax(0,0.9fr)_minmax(0,0.9fr)]"
    >
      <div className="bg-[#0d1218] px-3.5 py-2">
        <div className="text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
          Generation
        </div>
        <div
          id="stat-generation"
          className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100"
        >
          {formatNumber(stats.generation)}
        </div>
      </div>

      <div className="bg-[#0d1218] px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
            Population
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">
            {densityPct}%
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span
              id="stat-population"
              className="font-mono text-lg font-semibold tabular-nums"
              style={{ color: theme.swatch }}
            >
              {formatNumber(stats.population)}
            </span>
            <span className="hidden font-mono text-[10px] tabular-nums text-slate-500 sm:inline">
              /{formatNumber(totalCells)}
            </span>
          </div>
          <PopulationSparkline
            history={stats.populationHistory}
            color={theme.swatch}
          />
        </div>
      </div>

      <div className="bg-[#0d1218] px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
            Speed / FPS
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">
            tgt {speedFps}
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <span
            id="stat-fps"
            className="font-mono text-lg font-semibold tabular-nums"
            style={{ color: isRunning ? theme.swatch : '#fbbf24' }}
          >
            {isRunning ? stats.actualFps : 'IDLE'}
          </span>
          {isRunning && (
            <span className="font-mono text-[10px] uppercase text-slate-500">fps</span>
          )}
        </div>
      </div>

      <div className="bg-[#0d1218] px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
            Tick Time
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">
            {targetMs}ms/f
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline gap-1">
          <span
            id="stat-tick-ms"
            className="font-mono text-lg font-semibold tabular-nums text-slate-200"
          >
            {tickDisplay}
          </span>
          <span className="font-mono text-[10px] text-slate-500">ms</span>
        </div>
      </div>
    </section>
  );
}
