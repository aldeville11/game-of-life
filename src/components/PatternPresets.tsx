import { PATTERNS } from '../engine/patterns.ts';
import type {
  PatternDefinition,
  PatternId,
  ThemeId,
  ToolMode,
} from '../types/life.ts';
import { THEMES } from '../types/life.ts';

interface PatternPresetsProps {
  activePattern: PatternId | null;
  stampPatternId: PatternId;
  toolMode: ToolMode;
  themeId: ThemeId;
  onSelectPattern: (id: PatternId) => void;
  onToggleStampMode: () => void;
}

function PatternMiniPreview({
  pattern,
  isSelected,
  accent,
}: {
  pattern: PatternDefinition;
  isSelected: boolean;
  accent: string;
}) {
  const pad = 1.2;
  const viewW = pattern.width + pad * 2;
  const viewH = pattern.height + pad * 2;
  const cellFill = isSelected ? accent : '#7dd3fc';

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="h-6 w-full rounded bg-[#070a0e] p-0.5 ring-1 ring-slate-800/80"
      aria-hidden="true"
    >
      {pattern.cells.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x + pad}
          y={y + pad}
          width={0.84}
          height={0.84}
          rx={0.14}
          fill={cellFill}
        />
      ))}
    </svg>
  );
}

export function PatternPresets({
  activePattern,
  stampPatternId,
  toolMode,
  themeId,
  onSelectPattern,
  onToggleStampMode,
}: PatternPresetsProps) {
  const theme = THEMES[themeId];
  const isStamping = toolMode === 'stamp';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
          Presets
        </h2>
        <button
          id="btn-preset-mode-toggle"
          type="button"
          onClick={onToggleStampMode}
          title={
            isStamping
              ? 'Clicking a preset chooses which pattern to stamp onto the canvas'
              : 'Clicking a preset clears & centers it. Click to switch to Stamp mode.'
          }
          className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase transition-colors"
          style={
            isStamping
              ? {
                  borderColor: `${theme.swatch}70`,
                  backgroundColor: `${theme.swatch}1a`,
                  color: theme.swatch,
                }
              : {
                  borderColor: '#1f2937',
                  backgroundColor: '#0d1218',
                  color: '#94a3b8',
                }
          }
        >
          {isStamping ? 'Stamp Mode' : 'Replace'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {PATTERNS.map((pattern) => {
          const isSelected = isStamping
            ? stampPatternId === pattern.id
            : activePattern === pattern.id;
          return (
            <button
              key={pattern.id}
              id={`preset-${pattern.id}`}
              type="button"
              onClick={() => onSelectPattern(pattern.id)}
              title={
                isStamping
                  ? `Select ${pattern.name} for stamping onto the grid`
                  : pattern.description
              }
              className={`group flex flex-col gap-1 rounded-lg border p-1.5 text-left transition-colors ${
                isSelected
                  ? 'bg-[#111922] text-slate-100'
                  : 'border-slate-800/90 bg-[#0d1218] text-slate-300 hover:border-slate-700 hover:bg-[#121922]'
              }`}
              style={
                isSelected ? { borderColor: `${theme.swatch}88` } : undefined
              }
            >
              <PatternMiniPreview
                pattern={pattern}
                isSelected={isSelected}
                accent={theme.swatch}
              />
              <div className="flex min-w-0 items-baseline justify-between gap-1">
                <span className="truncate text-[11px] font-medium leading-tight text-slate-100">
                  {pattern.shortName}
                </span>
                <span className="shrink-0 font-mono text-[9px] leading-tight text-slate-500">
                  {pattern.period}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
