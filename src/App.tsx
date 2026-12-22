import { useCallback, useEffect, useState } from 'react';
import { ControlPanel } from './components/ControlPanel.tsx';
import { LifeCanvas } from './components/LifeCanvas.tsx';
import { RLEModal } from './components/RLEModal.tsx';
import { StatsDashboard } from './components/StatsDashboard.tsx';
import { useGameOfLife } from './hooks/useGameOfLife.ts';
import type { PatternId } from './types/life.ts';
import { THEMES } from './types/life.ts';

export function App() {
  const game = useGameOfLife();
  const [rleOpen, setRleOpen] = useState(false);

  const {
    togglePlay,
    stepOnce,
    randomize,
    clear,
    undo,
    redo,
    rotateStamp,
    setToolMode,
    setStampPatternId,
    loadPattern,
    toolMode,
    themeId,
    activeRule,
  } = game;

  const theme = THEMES[themeId];

  // Global keyboard shortcuts (ignored when typing inside inputs/modals)
  useEffect(() => {
    if (rleOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      const key = e.key.toLowerCase();
      const mod = e.metaKey || e.ctrlKey;

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' || key === 's') {
        e.preventDefault();
        stepOnce();
      } else if (key === 'r' && !mod) {
        e.preventDefault();
        randomize();
      } else if (key === 'c' && !mod) {
        e.preventDefault();
        clear();
      } else if (key === 't' && !mod) {
        e.preventDefault();
        rotateStamp();
      } else if (key === 'd' && !mod) {
        e.preventDefault();
        setToolMode('draw');
      } else if (key === 'p' && !mod) {
        e.preventDefault();
        setToolMode('stamp');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rleOpen, togglePlay, stepOnce, randomize, clear, undo, redo, rotateStamp, setToolMode]);

  const handleSelectPattern = useCallback(
    (id: PatternId) => {
      if (toolMode === 'stamp') {
        setStampPatternId(id);
      } else {
        loadPattern(id);
      }
    },
    [loadPattern, setStampPatternId, toolMode],
  );

  const handleToggleStampMode = useCallback(() => {
    setToolMode(toolMode === 'stamp' ? 'draw' : 'stamp');
  }, [setToolMode, toolMode]);

  return (
    <div
      className="min-h-dvh bg-[#070a0e] text-slate-100 lg:h-dvh lg:overflow-hidden"
      style={
        {
          '--accent': theme.swatch,
          '--accent-glow': `${theme.swatch}59`,
          '--accent-bright': theme.ageBuckets[0],
        } as React.CSSProperties
      }
    >
      <div className="mx-auto flex h-full max-w-[1600px] flex-col gap-3 p-3 sm:p-4">
        {/* Header & Telemetry Bar */}
        <header className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="grid h-9 w-9 grid-cols-3 gap-0.5 rounded-lg border border-slate-800 bg-[#0d1218] p-1.5"
              >
                <span className="rounded-[1px] bg-slate-800/70" />
                <span className="rounded-[1px]" style={{ backgroundColor: theme.swatch }} />
                <span className="rounded-[1px] bg-slate-800/70" />
                <span className="rounded-[1px] bg-slate-800/70" />
                <span className="rounded-[1px] bg-slate-800/70" />
                <span className="rounded-[1px]" style={{ backgroundColor: theme.swatch }} />
                <span className="rounded-[1px]" style={{ backgroundColor: theme.swatch }} />
                <span className="rounded-[1px]" style={{ backgroundColor: theme.swatch }} />
                <span className="rounded-[1px]" style={{ backgroundColor: theme.swatch }} />
              </div>

              <div>
                <h1 className="text-base font-bold tracking-[0.04em] text-slate-100 sm:text-lg">
                  Game of Life{' '}
                  <span className="font-mono text-xs font-medium text-slate-500">
                    // v4
                  </span>
                </h1>
                <p className="font-mono text-[10px] text-slate-400 sm:text-[11px]">
                  {activeRule.name} {activeRule.notation} · Uint8Array Engine
                </p>
              </div>
            </div>

            <div
              id="sim-status-badge"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider uppercase"
              style={
                game.isRunning
                  ? {
                      borderColor: `${theme.swatch}66`,
                      backgroundColor: `${theme.swatch}1a`,
                      color: theme.ageBuckets[0],
                    }
                  : {
                      borderColor: 'rgba(245, 158, 11, 0.35)',
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      color: '#fcd34d',
                    }
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${game.isRunning ? 'animate-pulse' : ''}`}
                style={{
                  backgroundColor: game.isRunning ? theme.swatch : '#fbbf24',
                }}
              />
              {game.isRunning ? 'Running' : 'Paused'}
            </div>
          </div>

          <div className="lg:min-w-[520px] xl:min-w-[600px]">
            <StatsDashboard
              stats={game.stats}
              dimensions={game.dimensions}
              isRunning={game.isRunning}
              speedFps={game.speedFps}
              themeId={game.themeId}
            />
          </div>
        </header>

        {/* Main Workspace: Hero Canvas + Control Deck */}
        <main className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_312px]">
          <div className="h-[min(60dvh,420px)] min-h-[340px] sm:h-[520px] lg:h-auto lg:min-h-0">
            <LifeCanvas
              dimensions={game.dimensions}
              boundaryMode={game.boundaryMode}
              generation={game.stats.generation}
              showGrid={game.showGrid}
              showTrails={game.showTrails}
              colorByAge={game.colorByAge}
              themeId={game.themeId}
              toolMode={game.toolMode}
              stampPatternId={game.stampPatternId}
              stampRotation={game.stampRotation}
              buffersRef={game.buffersRef}
              hoverCellRef={game.hoverCellRef}
              setRenderCallback={game.setRenderCallback}
              onToolModeChange={game.setToolMode}
              onRotateStamp={game.rotateStamp}
              onStrokeStart={game.pushUndoSnapshot}
              onShareLink={game.createShareLink}
              onStampCells={game.stampCellsAt}
              readCellAlive={game.readCellAlive}
              paintCell={game.paintCell}
            />
          </div>

          <ControlPanel
            isRunning={game.isRunning}
            speedFps={game.speedFps}
            dimensions={game.dimensions}
            boundaryMode={game.boundaryMode}
            ruleSelection={game.ruleSelection}
            customRuleNotation={game.customRuleNotation}
            customRuleError={game.customRuleError}
            activeRule={game.activeRule}
            showGrid={game.showGrid}
            showTrails={game.showTrails}
            colorByAge={game.colorByAge}
            themeId={game.themeId}
            toolMode={game.toolMode}
            stampPatternId={game.stampPatternId}
            randomDensity={game.randomDensity}
            activePattern={game.activePattern}
            canUndo={game.canUndo}
            canRedo={game.canRedo}
            onTogglePlay={game.togglePlay}
            onStep={game.stepOnce}
            onClear={game.clear}
            onRandomize={() => game.randomize()}
            onUndo={game.undo}
            onRedo={game.redo}
            onSpeedChange={game.setSpeedFps}
            onResizeGrid={game.resizeGrid}
            onBoundaryModeChange={game.setBoundaryMode}
            onRuleSelectionChange={game.setRuleSelection}
            onCustomRuleChange={game.setCustomRuleNotation}
            onShowGridChange={game.setShowGrid}
            onShowTrailsChange={game.setShowTrails}
            onColorByAgeChange={game.setColorByAge}
            onThemeChange={game.setThemeId}
            onRandomDensityChange={game.setRandomDensity}
            onSelectPattern={handleSelectPattern}
            onToggleStampMode={handleToggleStampMode}
            onOpenRLE={() => setRleOpen(true)}
          />
        </main>
      </div>

      {rleOpen && (
        <RLEModal
          isOpen={rleOpen}
          onClose={() => setRleOpen(false)}
          onExport={game.exportRLE}
          onImport={game.importRLE}
        />
      )}
    </div>
  );
}

export default App;
