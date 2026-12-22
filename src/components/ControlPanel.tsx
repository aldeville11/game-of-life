import {
  FileCode2,
  Grid3X3,
  Pause,
  Play,
  Redo2,
  Shuffle,
  Sparkles,
  StepForward,
  Trash2,
  Undo2,
  Waves,
} from 'lucide-react';
import type { RuleDefinition, RuleSelection } from '../engine/rules.ts';
import { RULES } from '../engine/rules.ts';
import type {
  BoundaryMode,
  GridDimensions,
  PatternId,
  ThemeId,
  ToolMode,
} from '../types/life.ts';
import {
  GRID_PRESETS,
  MAX_GRID_SIZE,
  MAX_SPEED_FPS,
  MIN_GRID_SIZE,
  MIN_SPEED_FPS,
  THEME_LIST,
  THEMES,
} from '../types/life.ts';
import { PatternPresets } from './PatternPresets.tsx';

interface ControlPanelProps {
  isRunning: boolean;
  speedFps: number;
  dimensions: GridDimensions;
  boundaryMode: BoundaryMode;
  ruleSelection: RuleSelection;
  customRuleNotation: string;
  customRuleError: string | null;
  activeRule: RuleDefinition;
  showGrid: boolean;
  showTrails: boolean;
  colorByAge: boolean;
  themeId: ThemeId;
  toolMode: ToolMode;
  stampPatternId: PatternId;
  randomDensity: number;
  activePattern: PatternId | null;
  canUndo: boolean;
  canRedo: boolean;
  onTogglePlay: () => void;
  onStep: () => void;
  onClear: () => void;
  onRandomize: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSpeedChange: (fps: number) => void;
  onResizeGrid: (cols: number, rows: number) => void;
  onBoundaryModeChange: (mode: BoundaryMode) => void;
  onRuleSelectionChange: (rule: RuleSelection) => void;
  onCustomRuleChange: (notation: string) => void;
  onShowGridChange: (show: boolean) => void;
  onShowTrailsChange: (show: boolean) => void;
  onColorByAgeChange: (color: boolean) => void;
  onThemeChange: (theme: ThemeId) => void;
  onRandomDensityChange: (density: number) => void;
  onSelectPattern: (id: PatternId) => void;
  onToggleStampMode: () => void;
  onOpenRLE: () => void;
}

export function ControlPanel({
  isRunning,
  speedFps,
  dimensions,
  boundaryMode,
  ruleSelection,
  customRuleNotation,
  customRuleError,
  activeRule,
  showGrid,
  showTrails,
  colorByAge,
  themeId,
  toolMode,
  stampPatternId,
  randomDensity,
  activePattern,
  canUndo,
  canRedo,
  onTogglePlay,
  onStep,
  onClear,
  onRandomize,
  onUndo,
  onRedo,
  onSpeedChange,
  onResizeGrid,
  onBoundaryModeChange,
  onRuleSelectionChange,
  onCustomRuleChange,
  onShowGridChange,
  onShowTrailsChange,
  onColorByAgeChange,
  onThemeChange,
  onRandomDensityChange,
  onSelectPattern,
  onToggleStampMode,
  onOpenRLE,
}: ControlPanelProps) {
  const intervalMs = Math.round(1000 / Math.max(1, speedFps));
  const theme = THEMES[themeId];

  return (
    <aside
      aria-label="Simulation controls"
      className="flex flex-col gap-2 rounded-xl border border-slate-800/90 bg-[#0b0f15] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)] lg:overflow-y-auto"
    >
      {/* Transport Controls */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
            Transport
          </h2>
          <div className="flex items-center gap-1">
            <button
              id="btn-undo"
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="rounded border border-slate-800 bg-[#10161e] p-1 text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 className="h-3 w-3" />
            </button>
            <button
              id="btn-redo"
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className="rounded border border-slate-800 bg-[#10161e] p-1 text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Redo2 className="h-3 w-3" />
            </button>
            <button
              id="btn-open-rle"
              type="button"
              onClick={onOpenRLE}
              title="Import or export Conway Life RLE patterns"
              className="flex items-center gap-1 rounded border border-slate-700/80 bg-[#10161e] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <FileCode2 className="h-3 w-3" style={{ color: theme.swatch }} />
              <span>RLE</span>
            </button>
          </div>
        </div>

        <button
          id="btn-play-pause"
          type="button"
          onClick={onTogglePlay}
          className="flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-1.5 text-sm font-semibold tracking-wide transition-colors"
          style={
            isRunning
              ? {
                  borderColor: 'rgba(245, 158, 11, 0.45)',
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  color: '#fcd34d',
                }
              : {
                  borderColor: `${theme.swatch}80`,
                  backgroundColor: `${theme.swatch}24`,
                  color: theme.ageBuckets[0],
                }
          }
        >
          {isRunning ? (
            <>
              <Pause className="h-4 w-4 fill-current" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              <span>Play</span>
            </>
          )}
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            id="btn-step"
            type="button"
            onClick={onStep}
            title="Advance 1 generation (Right Arrow or S)"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#10161f] px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-[#161f2b]"
          >
            <StepForward className="h-3.5 w-3.5 text-slate-300" />
            <span>Step</span>
          </button>

          <button
            id="btn-randomize"
            type="button"
            onClick={onRandomize}
            title="Seed random cells (R)"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#10161f] px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-[#161f2b]"
          >
            <Shuffle className="h-3.5 w-3.5" style={{ color: theme.swatch }} />
            <span>Seed</span>
          </button>

          <button
            id="btn-clear"
            type="button"
            onClick={onClear}
            title="Clear grid (C)"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#10161f] px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5 text-slate-400" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Speed & Random Density Sliders */}
      <div className="space-y-1.5 border-t border-slate-800/75 pt-2">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="slider-speed"
              className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase"
            >
              Tick Speed
            </label>
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: theme.swatch }}
            >
              {speedFps} FPS · {intervalMs}ms
            </span>
          </div>
          <input
            id="slider-speed"
            type="range"
            min={MIN_SPEED_FPS}
            max={MAX_SPEED_FPS}
            value={speedFps}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="retro-slider w-full"
          />
        </div>

        <div className="space-y-0.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="slider-density"
              className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase"
            >
              Seed Density
            </label>
            <span className="font-mono text-[11px] tabular-nums text-slate-300">
              {Math.round(randomDensity * 100)}%
            </span>
          </div>
          <input
            id="slider-density"
            type="range"
            min={10}
            max={70}
            step={2}
            value={Math.round(randomDensity * 100)}
            onChange={(e) => onRandomDensityChange(Number(e.target.value) / 100)}
            className="retro-slider w-full"
          />
        </div>
      </div>

      {/* Rule & Grid Size */}
      <div className="space-y-1.5 border-t border-slate-800/75 pt-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="select-rule"
            className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase"
          >
            Rule
          </label>
          <select
            id="select-rule"
            value={ruleSelection}
            onChange={(e) => onRuleSelectionChange(e.target.value as RuleSelection)}
            title={activeRule.description}
            className="rounded-md border border-slate-700/90 bg-[#0e141b] px-2 py-0.5 font-mono text-[11px] text-slate-100 focus:border-[var(--accent)] focus:outline-none"
          >
            {RULES.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.name} ({rule.notation})
              </option>
            ))}
            <option value="custom">Custom B/S…</option>
          </select>
        </div>

        {ruleSelection === 'custom' && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <input
                id="input-custom-rule"
                type="text"
                value={customRuleNotation}
                onChange={(e) => onCustomRuleChange(e.target.value)}
                placeholder="B368/S245 or 245/368"
                aria-label="Custom B/S rule notation"
                aria-invalid={Boolean(customRuleError)}
                className={`w-full rounded-md border bg-[#070a0e] px-2 py-1 font-mono text-[11px] text-slate-100 placeholder:text-slate-600 focus:outline-none ${
                  customRuleError
                    ? 'border-rose-500/70 focus:border-rose-400'
                    : 'border-slate-700/90 focus:border-[var(--accent)]'
                }`}
              />
              {!customRuleError && (
                <span
                  id="custom-rule-active-badge"
                  className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9.5px]"
                  style={{
                    borderColor: `${theme.swatch}55`,
                    color: theme.swatch,
                  }}
                >
                  {activeRule.notation}
                </span>
              )}
            </div>
            {customRuleError && (
              <p
                id="custom-rule-error"
                className="font-mono text-[9.5px] leading-tight text-rose-300"
              >
                {customRuleError}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {GRID_PRESETS.map((preset) => {
            const active =
              dimensions.cols === preset.cols && dimensions.rows === preset.rows;
            return (
              <button
                key={preset.label}
                id={`grid-${preset.cols}x${preset.rows}`}
                type="button"
                onClick={() => onResizeGrid(preset.cols, preset.rows)}
                className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                  active
                    ? 'bg-[#111922]'
                    : 'border-slate-800 bg-[#0e141b] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
                style={
                  active
                    ? { borderColor: `${theme.swatch}88`, color: theme.swatch }
                    : undefined
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="mb-0.5 flex justify-between font-mono text-[10px] text-slate-500">
              <label htmlFor="slider-cols">Cols</label>
              <span className="tabular-nums text-slate-300">{dimensions.cols}</span>
            </div>
            <input
              id="slider-cols"
              type="range"
              min={MIN_GRID_SIZE}
              max={MAX_GRID_SIZE}
              step={5}
              value={dimensions.cols}
              onChange={(e) => onResizeGrid(Number(e.target.value), dimensions.rows)}
              className="retro-slider w-full"
            />
          </div>
          <div>
            <div className="mb-0.5 flex justify-between font-mono text-[10px] text-slate-500">
              <label htmlFor="slider-rows">Rows</label>
              <span className="tabular-nums text-slate-300">{dimensions.rows}</span>
            </div>
            <input
              id="slider-rows"
              type="range"
              min={MIN_GRID_SIZE}
              max={MAX_GRID_SIZE}
              step={5}
              value={dimensions.rows}
              onChange={(e) => onResizeGrid(dimensions.cols, Number(e.target.value))}
              className="retro-slider w-full"
            />
          </div>
        </div>

        {/* Boundary Mode */}
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            id="boundary-wrap"
            type="button"
            onClick={() => onBoundaryModeChange('wrap')}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              boundaryMode === 'wrap'
                ? 'bg-[#111922]'
                : 'border-slate-800 bg-[#0e141b] text-slate-400 hover:text-slate-200'
            }`}
            style={
              boundaryMode === 'wrap'
                ? { borderColor: `${theme.swatch}70`, color: theme.swatch }
                : undefined
            }
          >
            Wrap Edges
          </button>
          <button
            id="boundary-bounded"
            type="button"
            onClick={() => onBoundaryModeChange('bounded')}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              boundaryMode === 'bounded'
                ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                : 'border-slate-800 bg-[#0e141b] text-slate-400 hover:text-slate-200'
            }`}
          >
            Solid Walls
          </button>
        </div>
      </div>

      {/* Preset Patterns */}
      <div className="border-t border-slate-800/75 pt-2">
        <PatternPresets
          activePattern={activePattern}
          stampPatternId={stampPatternId}
          toolMode={toolMode}
          themeId={themeId}
          onSelectPattern={onSelectPattern}
          onToggleStampMode={onToggleStampMode}
        />
      </div>

      {/* Display Toggles + Theme Swatches */}
      <div className="space-y-1.5 border-t border-slate-800/75 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
            Display
          </h2>
          <div
            role="group"
            aria-label="Phosphor color theme"
            className="flex items-center gap-1.5"
          >
            {THEME_LIST.map((item) => {
              const selected = item.id === themeId;
              return (
                <button
                  key={item.id}
                  id={`theme-${item.id}`}
                  type="button"
                  title={item.label}
                  aria-label={`${item.label} theme`}
                  aria-pressed={selected}
                  onClick={() => onThemeChange(item.id)}
                  className={`h-3.5 w-3.5 rounded-full transition-transform ${
                    selected
                      ? 'scale-110 ring-2 ring-slate-200/80 ring-offset-1 ring-offset-[#0b0f15]'
                      : 'opacity-70 hover:scale-105 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: item.swatch }}
                />
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            id="toggle-grid"
            type="button"
            aria-pressed={showGrid}
            onClick={() => onShowGridChange(!showGrid)}
            className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
              showGrid
                ? 'border-slate-600 bg-[#141d28] text-slate-100'
                : 'border-slate-800/80 bg-[#0c1117] text-slate-500 hover:text-slate-300'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>Grid</span>
          </button>

          <button
            id="toggle-trails"
            type="button"
            aria-pressed={showTrails}
            onClick={() => onShowTrailsChange(!showTrails)}
            className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
              showTrails
                ? 'border-slate-600 bg-[#141d28]'
                : 'border-slate-800/80 bg-[#0c1117] text-slate-500 hover:text-slate-300'
            }`}
            style={showTrails ? { color: theme.swatch } : undefined}
          >
            <Waves className="h-3.5 w-3.5" />
            <span>Trails</span>
          </button>

          <button
            id="toggle-age-color"
            type="button"
            aria-pressed={colorByAge}
            onClick={() => onColorByAgeChange(!colorByAge)}
            className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
              colorByAge
                ? 'border-slate-600 bg-[#141d28] text-sky-300'
                : 'border-slate-800/80 bg-[#0c1117] text-slate-500 hover:text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Age</span>
          </button>
        </div>
      </div>

      {/* Keyboard Shortcut Footer */}
      <div className="hidden border-t border-slate-800/70 pt-2 font-mono text-[9.5px] text-slate-500 lg:flex lg:flex-wrap lg:items-center lg:gap-x-2.5 lg:gap-y-1">
        <span><kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-300">Space</kbd> Play</span>
        <span><kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-300">→</kbd> Step</span>
        <span><kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-300">R</kbd> Seed</span>
        <span><kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-300">T</kbd> Rotate</span>
        <span><kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-300">C</kbd> Clear</span>
      </div>
    </aside>
  );
}
