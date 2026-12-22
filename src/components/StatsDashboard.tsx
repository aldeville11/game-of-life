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
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-800/90 bg-slate-800/70 sm:grid-cols-4"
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
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <span
            id="stat-population"
            className="font-mono text-lg font-semibold tabular-nums"
            style={{ color: theme.swatch }}
          >
            {formatNumber(stats.population)}
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">
            /{formatNumber(totalCells)}
          </span>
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
