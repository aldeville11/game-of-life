import { useCallback, useEffect, useRef, useState } from 'react';
import { PATTERN_MAP } from '../engine/patterns.ts';
import { decodeRLE, encodeRLE, getPatternBounds } from '../engine/rle.ts';
import type { RuleId } from '../engine/rules.ts';
import { findRuleIdByNotation, RULE_MAP } from '../engine/rules.ts';
import {
  clearGrid,
  countPopulation,
  createGridBuffer,
  getCell,
  randomizeGrid,
  resizeGridBuffer,
  setCell,
  stampPattern,
  stepGeneration,
} from '../engine/simulation.ts';
import type {
  BoundaryMode,
  CellCoord,
  GridDimensions,
  PatternId,
  RotationQuarter,
  SimulationStats,
  ThemeId,
  ToolMode,
} from '../types/life.ts';
import {
  DEFAULT_GRID_SIZE,
  DEFAULT_RANDOM_DENSITY,
  DEFAULT_SPEED_FPS,
  MAX_GRID_SIZE,
  MAX_SPEED_FPS,
  MIN_GRID_SIZE,
  MIN_SPEED_FPS,
} from '../types/life.ts';

const MAX_HISTORY_STEPS = 40;

interface HistorySnapshot {
  cols: number;
  rows: number;
  generation: number;
  grid: Uint8Array;
  age: Uint8Array;
  ruleId: RuleId;
  boundaryMode: BoundaryMode;
}

export interface GameOfLifeBuffers {
  current: Uint8Array;
  next: Uint8Array;
  age: Uint8Array;
  trails: Uint8Array;
  cols: number;
  rows: number;
}

export interface ImportRLEResult {
  name?: string;
  cellCount: number;
  width: number;
  height: number;
  resized: boolean;
  rule?: string;
  matchedRuleId?: RuleId | null;
}

export interface UseGameOfLifeReturn {
  dimensions: GridDimensions;
  isRunning: boolean;
  speedFps: number;
  boundaryMode: BoundaryMode;
  ruleId: RuleId;
  showGrid: boolean;
  showTrails: boolean;
  colorByAge: boolean;
  themeId: ThemeId;
  toolMode: ToolMode;
  stampPatternId: PatternId;
  stampRotation: RotationQuarter;
  randomDensity: number;
  activePattern: PatternId | null;
  canUndo: boolean;
  canRedo: boolean;
  stats: SimulationStats;
  buffersRef: React.MutableRefObject<GameOfLifeBuffers>;
  hoverCellRef: React.MutableRefObject<CellCoord | null>;
  renderVersionRef: React.MutableRefObject<number>;
  setRenderCallback: (fn: (() => void) | null) => void;
  togglePlay: () => void;
  pause: () => void;
  stepOnce: () => void;
  clear: () => void;
  randomize: (density?: number) => void;
  loadPattern: (patternId: PatternId) => void;
  stampCellsAt: (
    cells: ReadonlyArray<readonly [number, number]>,
    anchorCol: number,
    anchorRow: number,
  ) => void;
  pushUndoSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  exportRLE: () => string;
  importRLE: (rawText: string) => ImportRLEResult;
  setSpeedFps: (fps: number) => void;
  setBoundaryMode: (mode: BoundaryMode) => void;
  setRuleId: (rule: RuleId) => void;
  setShowGrid: (show: boolean) => void;
  setShowTrails: (show: boolean) => void;
  setColorByAge: (color: boolean) => void;
  setThemeId: (theme: ThemeId) => void;
  setToolMode: (mode: ToolMode) => void;
  setStampPatternId: (id: PatternId) => void;
  rotateStamp: () => void;
  setRandomDensity: (density: number) => void;
  resizeGrid: (cols: number, rows: number) => void;
  readCellAlive: (col: number, row: number) => boolean;
  paintCell: (col: number, row: number, alive: boolean) => boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Manages Conway's Game of Life (and B/S rule variants) using mutable Uint8Array
 * double buffers inside refs, plus ref-backed Undo/Redo history snapshots.
 */
export function useGameOfLife(): UseGameOfLifeReturn {
  const [dimensions, setDimensions] = useState<GridDimensions>(DEFAULT_GRID_SIZE);
  const [isRunning, setIsRunning] = useState(false);
  const [speedFps, setSpeedFpsState] = useState(DEFAULT_SPEED_FPS);
  const [boundaryMode, setBoundaryModeState] = useState<BoundaryMode>('wrap');
  const [ruleId, setRuleIdState] = useState<RuleId>('conway');
  const [showGrid, setShowGridState] = useState(true);
  const [showTrails, setShowTrailsState] = useState(true);
  const [colorByAge, setColorByAgeState] = useState(true);
  const [themeId, setThemeIdState] = useState<ThemeId>('mint');
  const [toolMode, setToolModeState] = useState<ToolMode>('draw');
  const [stampPatternId, setStampPatternIdState] = useState<PatternId>('glider');
  const [stampRotation, setStampRotationState] = useState<RotationQuarter>(0);
  const [randomDensity, setRandomDensityState] = useState(DEFAULT_RANDOM_DENSITY);
  const [activePattern, setActivePattern] = useState<PatternId | null>('gosper-gun');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const initialPop = PATTERN_MAP['gosper-gun'].cells.length;
  const buffersRef = useRef<GameOfLifeBuffers>({
    current: createGridBuffer(DEFAULT_GRID_SIZE.cols, DEFAULT_GRID_SIZE.rows),
    next: createGridBuffer(DEFAULT_GRID_SIZE.cols, DEFAULT_GRID_SIZE.rows),
    age: createGridBuffer(DEFAULT_GRID_SIZE.cols, DEFAULT_GRID_SIZE.rows),
    trails: createGridBuffer(DEFAULT_GRID_SIZE.cols, DEFAULT_GRID_SIZE.rows),
    cols: DEFAULT_GRID_SIZE.cols,
    rows: DEFAULT_GRID_SIZE.rows,
  });
  const initializedRef = useRef(false);

  const [stats, setStats] = useState<SimulationStats>({
    generation: 0,
    population: initialPop,
    actualFps: 0,
    tickMs: 0,
    density: initialPop / (DEFAULT_GRID_SIZE.cols * DEFAULT_GRID_SIZE.rows),
  });

  const generationRef = useRef(0);
  const populationRef = useRef(initialPop);
  const speedFpsRef = useRef(DEFAULT_SPEED_FPS);
  const boundaryModeRef = useRef<BoundaryMode>('wrap');
  const ruleIdRef = useRef<RuleId>('conway');
  const isRunningRef = useRef(false);
  const hoverCellRef = useRef<CellCoord | null>(null);
  const renderVersionRef = useRef(0);
  const renderCallbackRef = useRef<(() => void) | null>(null);

  // Ref-backed Undo/Redo stacks (capped at MAX_HISTORY_STEPS)
  const pastRef = useRef<HistorySnapshot[]>([]);
  const futureRef = useRef<HistorySnapshot[]>([]);

  // Rolling telemetry trackers
  const smoothedTickMsRef = useRef(0);
  const tickCountWindowRef = useRef(0);
  const fpsWindowStartRef = useRef(0);
  const actualFpsRef = useRef(0);
  const lastStatsPushRef = useRef(0);

  const requestDraw = useCallback(() => {
    renderVersionRef.current++;
    renderCallbackRef.current?.();
  }, []);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const captureSnapshot = useCallback((): HistorySnapshot => {
    const buf = buffersRef.current;
    return {
      cols: buf.cols,
      rows: buf.rows,
      generation: generationRef.current,
      grid: new Uint8Array(buf.current),
      age: new Uint8Array(buf.age),
      ruleId: ruleIdRef.current,
      boundaryMode: boundaryModeRef.current,
    };
  }, []);

  const pushUndoSnapshot = useCallback(() => {
    const snap = captureSnapshot();
    const past = pastRef.current;
    past.push(snap);
    if (past.length > MAX_HISTORY_STEPS) {
      past.shift();
    }
    futureRef.current.length = 0;
    syncHistoryFlags();
  }, [captureSnapshot, syncHistoryFlags]);

  const restoreSnapshot = useCallback(
    (snap: HistorySnapshot) => {
      const prev = buffersRef.current;
      const trails = createGridBuffer(snap.cols, snap.rows);
      const next = createGridBuffer(snap.cols, snap.rows);
      buffersRef.current = {
        current: new Uint8Array(snap.grid),
        next,
        age: new Uint8Array(snap.age),
        trails,
        cols: snap.cols,
        rows: snap.rows,
      };
      generationRef.current = snap.generation;
      populationRef.current = countPopulation(snap.grid);
      smoothedTickMsRef.current = 0;

      if (prev.cols !== snap.cols || prev.rows !== snap.rows) {
        setDimensions({ cols: snap.cols, rows: snap.rows });
      }
      if (ruleIdRef.current !== snap.ruleId) {
        ruleIdRef.current = snap.ruleId;
        setRuleIdState(snap.ruleId);
      }
      if (boundaryModeRef.current !== snap.boundaryMode) {
        boundaryModeRef.current = snap.boundaryMode;
        setBoundaryModeState(snap.boundaryMode);
      }
      setActivePattern(null);
      requestDraw();
    },
    [requestDraw],
  );

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const buf = buffersRef.current;
    stampPattern(buf.current, buf.cols, buf.rows, PATTERN_MAP['gosper-gun'].cells, {
      clearFirst: true,
      age: buf.age,
      trails: buf.trails,
    });
    populationRef.current = countPopulation(buf.current);
    requestDraw();
  }, [requestDraw]);

  const pushStatsSnapshot = useCallback((force = false) => {
    const now = performance.now();
    if (!force && now - lastStatsPushRef.current < 85) {
      return;
    }
    lastStatsPushRef.current = now;
    const buf = buffersRef.current;
    const total = buf.cols * buf.rows;
    setStats({
      generation: generationRef.current,
      population: populationRef.current,
      actualFps: isRunningRef.current ? actualFpsRef.current : 0,
      tickMs: smoothedTickMsRef.current,
      density: total > 0 ? populationRef.current / total : 0,
    });
  }, []);

  const performTick = useCallback(() => {
    const buf = buffersRef.current;
    const activeRule =
      ruleIdRef.current === 'conway' ? undefined : RULE_MAP[ruleIdRef.current];
    const t0 = performance.now();
    const { population } = stepGeneration(
      buf.current,
      buf.next,
      buf.cols,
      buf.rows,
      boundaryModeRef.current,
      buf.age,
      buf.trails,
      activeRule,
    );
    const dt = performance.now() - t0;

    // Double-buffer swap (zero allocation)
    const tmp = buf.current;
    buf.current = buf.next;
    buf.next = tmp;

    generationRef.current += 1;
    populationRef.current = population;
    smoothedTickMsRef.current =
      smoothedTickMsRef.current === 0 ? dt : smoothedTickMsRef.current * 0.8 + dt * 0.2;
    tickCountWindowRef.current += 1;
  }, []);

  // Main fixed-timestep animation loop
  useEffect(() => {
    isRunningRef.current = isRunning;
    if (!isRunning) {
      actualFpsRef.current = 0;
      tickCountWindowRef.current = 0;
      pushStatsSnapshot(true);
      return;
    }

    let rafId = 0;
    let lastFrameTime = performance.now();
    let accumulator = 0;
    fpsWindowStartRef.current = lastFrameTime;
    tickCountWindowRef.current = 0;

    const loop = (now: number) => {
      const elapsed = Math.min(now - lastFrameTime, 100);
      lastFrameTime = now;
      accumulator += elapsed;

      const intervalMs = 1000 / Math.max(1, speedFpsRef.current);
      let stepped = false;
      let stepsThisFrame = 0;
      const maxStepsPerFrame = 4;

      while (accumulator >= intervalMs && stepsThisFrame < maxStepsPerFrame) {
        performTick();
        accumulator -= intervalMs;
        stepsThisFrame++;
        stepped = true;
      }

      if (stepsThisFrame >= maxStepsPerFrame) {
        accumulator = 0;
      }

      if (stepped) {
        requestDraw();
      }

      const fpsElapsed = now - fpsWindowStartRef.current;
      if (fpsElapsed >= 400) {
        actualFpsRef.current = Math.round((tickCountWindowRef.current * 1000) / fpsElapsed);
        tickCountWindowRef.current = 0;
        fpsWindowStartRef.current = now;
      }

      pushStatsSnapshot(false);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, performTick, pushStatsSnapshot, requestDraw]);

  const setRenderCallback = useCallback((fn: (() => void) | null) => {
    renderCallbackRef.current = fn;
    fn?.();
  }, []);

  const togglePlay = useCallback(() => {
    setIsRunning((prev) => {
      if (!prev) {
        pushUndoSnapshot();
      }
      return !prev;
    });
  }, [pushUndoSnapshot]);

  const pause = useCallback(() => {
    setIsRunning(false);
  }, []);

  const undo = useCallback(() => {
    const snap = pastRef.current.pop();
    if (!snap) return;
    setIsRunning(false);
    isRunningRef.current = false;
    futureRef.current.push(captureSnapshot());
    restoreSnapshot(snap);
    syncHistoryFlags();
    pushStatsSnapshot(true);
  }, [captureSnapshot, pushStatsSnapshot, restoreSnapshot, syncHistoryFlags]);

  const redo = useCallback(() => {
    const snap = futureRef.current.pop();
    if (!snap) return;
    setIsRunning(false);
    isRunningRef.current = false;
    pastRef.current.push(captureSnapshot());
    restoreSnapshot(snap);
    syncHistoryFlags();
    pushStatsSnapshot(true);
  }, [captureSnapshot, pushStatsSnapshot, restoreSnapshot, syncHistoryFlags]);

  const stepOnce = useCallback(() => {
    setIsRunning(false);
    isRunningRef.current = false;
    pushUndoSnapshot();
    performTick();
    requestDraw();
    pushStatsSnapshot(true);
  }, [performTick, pushStatsSnapshot, pushUndoSnapshot, requestDraw]);

  const clear = useCallback(() => {
    setIsRunning(false);
    isRunningRef.current = false;
    if (populationRef.current > 0 || generationRef.current > 0) {
      pushUndoSnapshot();
    }
    const buf = buffersRef.current;
    clearGrid(buf.current, buf.age, buf.trails);
    generationRef.current = 0;
    populationRef.current = 0;
    smoothedTickMsRef.current = 0;
    setActivePattern(null);
    requestDraw();
    pushStatsSnapshot(true);
  }, [pushStatsSnapshot, pushUndoSnapshot, requestDraw]);

  const randomize = useCallback(
    (densityOverride?: number) => {
      pushUndoSnapshot();
      const targetDensity = densityOverride ?? randomDensity;
      const buf = buffersRef.current;
      const pop = randomizeGrid(buf.current, targetDensity, buf.age, buf.trails);
      generationRef.current = 0;
      populationRef.current = pop;
      smoothedTickMsRef.current = 0;
      setActivePattern(null);
      requestDraw();
      pushStatsSnapshot(true);
    },
    [pushStatsSnapshot, pushUndoSnapshot, randomDensity, requestDraw],
  );

  const resizeGrid = useCallback(
    (rawCols: number, rawRows: number) => {
      const cols = clamp(rawCols, MIN_GRID_SIZE, MAX_GRID_SIZE);
      const rows = clamp(rawRows, MIN_GRID_SIZE, MAX_GRID_SIZE);
      const prev = buffersRef.current;
      if (cols === prev.cols && rows === prev.rows) {
        return;
      }

      pushUndoSnapshot();
      const current = resizeGridBuffer(prev.current, prev.cols, prev.rows, cols, rows);
      const age = resizeGridBuffer(prev.age, prev.cols, prev.rows, cols, rows);
      const trails = resizeGridBuffer(prev.trails, prev.cols, prev.rows, cols, rows);
      const next = createGridBuffer(cols, rows);

      buffersRef.current = { current, next, age, trails, cols, rows };
      populationRef.current = countPopulation(current);
      setDimensions({ cols, rows });
      requestDraw();
      pushStatsSnapshot(true);
    },
    [pushStatsSnapshot, pushUndoSnapshot, requestDraw],
  );

  const loadPattern = useCallback(
    (patternId: PatternId) => {
      const pattern = PATTERN_MAP[patternId];
      setIsRunning(false);
      isRunningRef.current = false;
      pushUndoSnapshot();

      let buf = buffersRef.current;
      if (buf.cols < pattern.minCols || buf.rows < pattern.minRows) {
        const cols = Math.max(buf.cols, pattern.minCols);
        const rows = Math.max(buf.rows, pattern.minRows);
        buf = {
          current: createGridBuffer(cols, rows),
          next: createGridBuffer(cols, rows),
          age: createGridBuffer(cols, rows),
          trails: createGridBuffer(cols, rows),
          cols,
          rows,
        };
        buffersRef.current = buf;
        setDimensions({ cols, rows });
      }

      const pop = stampPattern(buf.current, buf.cols, buf.rows, pattern.cells, {
        clearFirst: true,
        age: buf.age,
        trails: buf.trails,
      });

      generationRef.current = 0;
      populationRef.current = pop;
      smoothedTickMsRef.current = 0;
      setActivePattern(patternId);
      setStampPatternIdState(patternId);
      requestDraw();
      pushStatsSnapshot(true);
    },
    [pushStatsSnapshot, pushUndoSnapshot, requestDraw],
  );

  const stampCellsAt = useCallback(
    (
      cells: ReadonlyArray<readonly [number, number]>,
      anchorCol: number,
      anchorRow: number,
    ) => {
      if (cells.length === 0) return;
      pushUndoSnapshot();
      const buf = buffersRef.current;
      const pop = stampPattern(buf.current, buf.cols, buf.rows, cells, {
        clearFirst: false,
        offsetCol: anchorCol,
        offsetRow: anchorRow,
        age: buf.age,
        trails: buf.trails,
      });
      populationRef.current = pop;
      setActivePattern(null);
      requestDraw();
      pushStatsSnapshot(true);
    },
    [pushStatsSnapshot, pushUndoSnapshot, requestDraw],
  );

  const exportRLE = useCallback((): string => {
    const buf = buffersRef.current;
    const rule = RULE_MAP[ruleIdRef.current];
    const name = activePattern
      ? PATTERN_MAP[activePattern].name
      : `${rule.name} (${buf.cols}x${buf.rows}, Gen ${generationRef.current})`;
    return encodeRLE(buf.current, buf.cols, buf.rows, {
      name,
      comment: `Exported from Game of Life v3 · Pop ${populationRef.current}`,
      rule: rule.notation,
    });
  }, [activePattern]);

  const importRLE = useCallback(
    (rawText: string): ImportRLEResult => {
      const decoded = decodeRLE(rawText);
      const bounds = getPatternBounds(decoded.cells);
      const neededCols = Math.max(bounds.width + 6, decoded.width);
      const neededRows = Math.max(bounds.height + 6, decoded.height);

      setIsRunning(false);
      isRunningRef.current = false;
      pushUndoSnapshot();

      const matchedRuleId = findRuleIdByNotation(decoded.rule);
      if (matchedRuleId) {
        ruleIdRef.current = matchedRuleId;
        setRuleIdState(matchedRuleId);
      }

      let buf = buffersRef.current;
      let resized = false;
      if (neededCols > buf.cols || neededRows > buf.rows) {
        const cols = clamp(Math.max(buf.cols, neededCols), MIN_GRID_SIZE, MAX_GRID_SIZE);
        const rows = clamp(Math.max(buf.rows, neededRows), MIN_GRID_SIZE, MAX_GRID_SIZE);
        buf = {
          current: createGridBuffer(cols, rows),
          next: createGridBuffer(cols, rows),
          age: createGridBuffer(cols, rows),
          trails: createGridBuffer(cols, rows),
          cols,
          rows,
        };
        buffersRef.current = buf;
        setDimensions({ cols, rows });
        resized = true;
      }

      const pop = stampPattern(buf.current, buf.cols, buf.rows, decoded.cells, {
        clearFirst: true,
        age: buf.age,
        trails: buf.trails,
      });

      generationRef.current = 0;
      populationRef.current = pop;
      smoothedTickMsRef.current = 0;
      setActivePattern(null);
      requestDraw();
      pushStatsSnapshot(true);

      return {
        name: decoded.name,
        cellCount: pop,
        width: bounds.width,
        height: bounds.height,
        resized,
        rule: decoded.rule,
        matchedRuleId,
      };
    },
    [pushStatsSnapshot, pushUndoSnapshot, requestDraw],
  );

  const setSpeedFps = useCallback((fps: number) => {
    const next = clamp(fps, MIN_SPEED_FPS, MAX_SPEED_FPS);
    speedFpsRef.current = next;
    setSpeedFpsState(next);
  }, []);

  const setBoundaryMode = useCallback(
    (mode: BoundaryMode) => {
      boundaryModeRef.current = mode;
      setBoundaryModeState(mode);
      requestDraw();
    },
    [requestDraw],
  );

  const setRuleId = useCallback((rule: RuleId) => {
    ruleIdRef.current = rule;
    setRuleIdState(rule);
  }, []);

  const setShowGrid = useCallback(
    (show: boolean) => {
      setShowGridState(show);
      requestDraw();
    },
    [requestDraw],
  );

  const setShowTrails = useCallback(
    (show: boolean) => {
      setShowTrailsState(show);
      requestDraw();
    },
    [requestDraw],
  );

  const setColorByAge = useCallback(
    (color: boolean) => {
      setColorByAgeState(color);
      requestDraw();
    },
    [requestDraw],
  );

  const setThemeId = useCallback(
    (theme: ThemeId) => {
      setThemeIdState(theme);
      requestDraw();
    },
    [requestDraw],
  );

  const setToolMode = useCallback(
    (mode: ToolMode) => {
      setToolModeState(mode);
      requestDraw();
    },
    [requestDraw],
  );

  const setStampPatternId = useCallback(
    (id: PatternId) => {
      setStampPatternIdState(id);
      requestDraw();
    },
    [requestDraw],
  );

  const rotateStamp = useCallback(() => {
    setStampRotationState((prev) => ((prev + 1) % 4) as RotationQuarter);
    requestDraw();
  }, [requestDraw]);

  const setRandomDensity = useCallback((density: number) => {
    setRandomDensityState(Math.max(0.05, Math.min(0.8, density)));
  }, []);

  const readCellAlive = useCallback((col: number, row: number): boolean => {
    const buf = buffersRef.current;
    return getCell(buf.current, col, row, buf.cols, buf.rows) === 1;
  }, []);

  const paintCell = useCallback(
    (col: number, row: number, alive: boolean): boolean => {
      const buf = buffersRef.current;
      const changed = setCell(buf.current, col, row, buf.cols, buf.rows, alive, buf.age);
      if (changed) {
        if (alive) {
          buf.trails[row * buf.cols + col] = 0;
          populationRef.current += 1;
        } else {
          populationRef.current = Math.max(0, populationRef.current - 1);
        }
        setActivePattern(null);
        requestDraw();
        pushStatsSnapshot(true);
      }
      return changed;
    },
    [pushStatsSnapshot, requestDraw],
  );

  return {
    dimensions,
    isRunning,
    speedFps,
    boundaryMode,
    ruleId,
    showGrid,
    showTrails,
    colorByAge,
    themeId,
    toolMode,
    stampPatternId,
    stampRotation,
    randomDensity,
    activePattern,
    canUndo,
    canRedo,
    stats,
    buffersRef,
    hoverCellRef,
    renderVersionRef,
    setRenderCallback,
    togglePlay,
    pause,
    stepOnce,
    clear,
    randomize,
    loadPattern,
    stampCellsAt,
    pushUndoSnapshot,
    undo,
    redo,
    exportRLE,
    importRLE,
    setSpeedFps,
    setBoundaryMode,
    setRuleId,
    setShowGrid,
    setShowTrails,
    setColorByAge,
    setThemeId,
    setToolMode,
    setStampPatternId,
    rotateStamp,
    setRandomDensity,
    resizeGrid,
    readCellAlive,
    paintCell,
  };
}
