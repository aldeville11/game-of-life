import {
  Camera,
  Check,
  Hand,
  Maximize2,
  Pencil,
  RotateCw,
  Share2,
  Stamp,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeGridViewport,
  LifeCanvasRenderer,
  pointToCell,
} from '../canvas/renderer.ts';
import type { GridViewport } from '../canvas/renderer.ts';
import { PATTERN_MAP } from '../engine/patterns.ts';
import { getPatternBounds, rotatePatternCells } from '../engine/rle.ts';
import type { GameOfLifeBuffers } from '../hooks/useGameOfLife.ts';
import type {
  BoundaryMode,
  CameraState,
  CellCoord,
  GhostPreview,
  GridDimensions,
  PatternId,
  RotationQuarter,
  ThemeId,
  ToolMode,
} from '../types/life.ts';
import { MAX_ZOOM, MIN_ZOOM, THEMES } from '../types/life.ts';

interface LifeCanvasProps {
  dimensions: GridDimensions;
  boundaryMode: BoundaryMode;
  generation: number;
  showGrid: boolean;
  showTrails: boolean;
  colorByAge: boolean;
  themeId: ThemeId;
  toolMode: ToolMode;
  stampPatternId: PatternId;
  stampRotation: RotationQuarter;
  buffersRef: React.MutableRefObject<GameOfLifeBuffers>;
  hoverCellRef: React.MutableRefObject<CellCoord | null>;
  setRenderCallback: (fn: (() => void) | null) => void;
  onToolModeChange: (mode: ToolMode) => void;
  onRotateStamp: () => void;
  onStrokeStart: () => void;
  onShareLink: () => string;
  onStampCells: (
    cells: ReadonlyArray<readonly [number, number]>,
    anchorCol: number,
    anchorRow: number,
  ) => void;
  readCellAlive: (col: number, row: number) => boolean;
  paintCell: (col: number, row: number, alive: boolean) => boolean;
}

/**
 * Steps along a line from (x0, y0) to (x1, y1) using Bresenham's algorithm
 * so fast mouse/touch dragging draws continuous cell strokes with zero gaps.
 */
function forEachLineCell(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  visit: (col: number, row: number) => void,
): void {
  let col = x0;
  let row = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  for (;;) {
    visit(col, row);
    if (col === x1 && row === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      col += sx;
    }
    if (e2 < dx) {
      err += dx;
      row += sy;
    }
  }
}

export function LifeCanvas({
  dimensions,
  boundaryMode,
  generation,
  showGrid,
  showTrails,
  colorByAge,
  themeId,
  toolMode,
  stampPatternId,
  stampRotation,
  buffersRef,
  hoverCellRef,
  setRenderCallback,
  onToolModeChange,
  onRotateStamp,
  onStrokeStart,
  onShareLink,
  onStampCells,
  readCellAlive,
  paintCell,
}: LifeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LifeCanvasRenderer | null>(null);
  const sizeRef = useRef({ width: 600, height: 600 });
  const cameraRef = useRef<CameraState>({ zoom: 1, panX: 0, panY: 0 });
  const viewportRef = useRef<GridViewport>({
    width: 600,
    height: 600,
    cellWidth: 8,
    cellHeight: 8,
    offsetX: 0,
    offsetY: 0,
    boardWidth: 600,
    boardHeight: 600,
  });

  const interactionRef = useRef<{
    mode: 'idle' | 'draw' | 'pan';
    pointerId: number | null;
    targetAlive: boolean;
    lastCell: CellCoord | null;
    panStartX: number;
    panStartY: number;
    panOriginX: number;
    panOriginY: number;
  }>({
    mode: 'idle',
    pointerId: null,
    targetAlive: true,
    lastCell: null,
    panStartX: 0,
    panStartY: 0,
    panOriginX: 0,
    panOriginY: 0,
  });

  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState(100);
  const [isPanningVisual, setIsPanningVisual] = useState(false);
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const rotatedStampCells = useMemo(
    () => rotatePatternCells(PATTERN_MAP[stampPatternId].cells, stampRotation),
    [stampPatternId, stampRotation],
  );
  const stampBounds = useMemo(
    () => getPatternBounds(rotatedStampCells),
    [rotatedStampCells],
  );

  const optionsRef = useRef({
    showGrid,
    showTrails,
    colorByAge,
    boundaryMode,
    themeId,
    toolMode,
    rotatedStampCells,
    stampBounds,
  });

  useEffect(() => {
    optionsRef.current = {
      showGrid,
      showTrails,
      colorByAge,
      boundaryMode,
      themeId,
      toolMode,
      rotatedStampCells,
      stampBounds,
    };
  }, [
    showGrid,
    showTrails,
    colorByAge,
    boundaryMode,
    themeId,
    toolMode,
    rotatedStampCells,
    stampBounds,
  ]);

  const recomputeViewport = useCallback(
    (cols: number, rows: number) => {
      viewportRef.current = computeGridViewport(
        sizeRef.current.width,
        sizeRef.current.height,
        cols,
        rows,
        cameraRef.current,
      );
    },
    [],
  );

  const drawNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new LifeCanvasRenderer();
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const buf = buffersRef.current;
    const opts = optionsRef.current;
    const hover = hoverCellRef.current;

    let ghostPreview: GhostPreview | null = null;
    if (opts.toolMode === 'stamp' && hover) {
      ghostPreview = {
        cells: opts.rotatedStampCells,
        anchorCol: hover.col - Math.floor(opts.stampBounds.width / 2),
        anchorRow: hover.row - Math.floor(opts.stampBounds.height / 2),
      };
    }

    rendererRef.current.render(
      ctx,
      viewportRef.current,
      dpr,
      buf.current,
      buf.age,
      buf.trails,
      buf.cols,
      buf.rows,
      {
        showGrid: opts.showGrid,
        showTrails: opts.showTrails,
        colorByAge: opts.colorByAge,
        boundaryMode: opts.boundaryMode,
        themeId: opts.themeId,
        hoverCell: opts.toolMode === 'draw' ? hover : null,
        ghostPreview,
      },
    );
  }, [buffersRef, hoverCellRef]);

  // Register direct canvas draw callback with simulation hook
  useEffect(() => {
    setRenderCallback(drawNow);
    return () => setRenderCallback(null);
  }, [drawNow, setRenderCallback]);

  // Recompute viewport & canvas backing resolution on resize or grid dimension changes
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const width = Math.max(160, Math.floor(container.clientWidth));
      const height = Math.max(160, Math.floor(container.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);

      if (
        sizeRef.current.width !== width ||
        sizeRef.current.height !== height ||
        canvas.width !== targetW ||
        canvas.height !== targetH
      ) {
        sizeRef.current = { width, height };
        canvas.width = targetW;
        canvas.height = targetH;
      }

      recomputeViewport(dimensions.cols, dimensions.rows);
      drawNow();
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [dimensions.cols, dimensions.rows, drawNow, recomputeViewport]);

  // Redraw immediately when visual options or tool/stamp settings change
  useEffect(() => {
    drawNow();
  }, [
    showGrid,
    showTrails,
    colorByAge,
    boundaryMode,
    themeId,
    toolMode,
    rotatedStampCells,
    drawNow,
  ]);

  const applyZoom = useCallback(
    (nextZoomRaw: number, anchorX?: number, anchorY?: number) => {
      const prev = cameraRef.current;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
      if (Math.abs(nextZoom - prev.zoom) < 0.001) return;

      const cx = anchorX ?? sizeRef.current.width / 2;
      const cy = anchorY ?? sizeRef.current.height / 2;
      const ratio = nextZoom / prev.zoom;
      const dx = cx - sizeRef.current.width / 2;
      const dy = cy - sizeRef.current.height / 2;

      cameraRef.current = {
        zoom: nextZoom,
        panX: dx - (dx - prev.panX) * ratio,
        panY: dy - (dy - prev.panY) * ratio,
      };
      setZoomPct(Math.round(nextZoom * 100));
      const buf = buffersRef.current;
      recomputeViewport(buf.cols, buf.rows);
      drawNow();
    },
    [buffersRef, drawNow, recomputeViewport],
  );

  const resetCamera = useCallback(() => {
    cameraRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoomPct(100);
    const buf = buffersRef.current;
    recomputeViewport(buf.cols, buf.rows);
    drawNow();
  }, [buffersRef, drawNow, recomputeViewport]);

  // Native non-passive wheel listener for smooth cursor-anchored zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      applyZoom(cameraRef.current.zoom * factor, localX, localY);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [applyZoom]);

  const getCellFromEvent = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>): CellCoord | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const buf = buffersRef.current;
      return pointToCell(x, y, viewportRef.current, buf.cols, buf.rows);
    },
    [buffersRef],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      // Middle-button, Shift+drag, or Pan tool mode pans the camera
      const wantsPan =
        toolMode === 'pan' ||
        e.button === 1 ||
        (e.pointerType === 'mouse' && e.button === 0 && e.shiftKey);

      if (wantsPan) {
        e.currentTarget.setPointerCapture(e.pointerId);
        interactionRef.current = {
          mode: 'pan',
          pointerId: e.pointerId,
          targetAlive: true,
          lastCell: null,
          panStartX: e.clientX,
          panStartY: e.clientY,
          panOriginX: cameraRef.current.panX,
          panOriginY: cameraRef.current.panY,
        };
        setIsPanningVisual(true);
        return;
      }

      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const cell = getCellFromEvent(e);
      if (!cell) return;

      if (toolMode === 'stamp') {
        const opts = optionsRef.current;
        const anchorCol = cell.col - Math.floor(opts.stampBounds.width / 2);
        const anchorRow = cell.row - Math.floor(opts.stampBounds.height / 2);
        onStampCells(opts.rotatedStampCells, anchorCol, anchorRow);
        hoverCellRef.current = e.pointerType === 'mouse' ? cell : null;
        setHoverLabel(`${cell.col}, ${cell.row}`);
        drawNow();
        return;
      }

      e.currentTarget.setPointerCapture(e.pointerId);
      onStrokeStart();
      const nextAlive = !readCellAlive(cell.col, cell.row);
      interactionRef.current = {
        mode: 'draw',
        pointerId: e.pointerId,
        targetAlive: nextAlive,
        lastCell: cell,
        panStartX: 0,
        panStartY: 0,
        panOriginX: 0,
        panOriginY: 0,
      };
      hoverCellRef.current = e.pointerType === 'mouse' ? cell : null;
      paintCell(cell.col, cell.row, nextAlive);
      setHoverLabel(`${cell.col}, ${cell.row}`);
    },
    [
      drawNow,
      getCellFromEvent,
      hoverCellRef,
      onStampCells,
      onStrokeStart,
      paintCell,
      readCellAlive,
      toolMode,
    ],
  );

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `game-of-life-${dimensions.cols}x${dimensions.rows}-gen-${generation}.png`;
      link.click();
      URL.revokeObjectURL(url);
      setSnapshotSaved(true);
      window.setTimeout(() => setSnapshotSaved(false), 1600);
    }, 'image/png');
  }, [dimensions.cols, dimensions.rows, generation]);

  const handleShare = useCallback(async () => {
    const shareUrl = onShareLink();
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // URL hash is still updated via history.replaceState even if clipboard is denied
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  }, [onShareLink]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const state = interactionRef.current;

      if (state.mode === 'pan' && state.pointerId === e.pointerId) {
        cameraRef.current = {
          ...cameraRef.current,
          panX: state.panOriginX + (e.clientX - state.panStartX),
          panY: state.panOriginY + (e.clientY - state.panStartY),
        };
        const buf = buffersRef.current;
        recomputeViewport(buf.cols, buf.rows);
        drawNow();
        return;
      }

      const cell = getCellFromEvent(e);
      const prevHover = hoverCellRef.current;

      if (e.pointerType === 'mouse') {
        hoverCellRef.current = cell;
        if (prevHover?.col !== cell?.col || prevHover?.row !== cell?.row) {
          setHoverLabel(cell ? `${cell.col}, ${cell.row}` : null);
          drawNow();
        }
      }

      if (state.mode !== 'draw' || state.pointerId !== e.pointerId || !cell) {
        return;
      }

      if (state.lastCell) {
        forEachLineCell(
          state.lastCell.col,
          state.lastCell.row,
          cell.col,
          cell.row,
          (c, r) => {
            paintCell(c, r, state.targetAlive);
          },
        );
      } else {
        paintCell(cell.col, cell.row, state.targetAlive);
      }
      state.lastCell = cell;
      if (e.pointerType === 'mouse') {
        setHoverLabel(`${cell.col}, ${cell.row}`);
      }
    },
    [buffersRef, drawNow, getCellFromEvent, hoverCellRef, paintCell, recomputeViewport],
  );

  const endInteraction = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = interactionRef.current;
    if (state.pointerId === e.pointerId) {
      state.mode = 'idle';
      state.pointerId = null;
      state.lastCell = null;
      setIsPanningVisual(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    hoverCellRef.current = null;
    setHoverLabel(null);
    drawNow();
  }, [drawNow, hoverCellRef]);

  const theme = THEMES[themeId];
  const cursorClass =
    isPanningVisual
      ? 'cursor-grabbing'
      : toolMode === 'pan'
        ? 'cursor-grab'
        : toolMode === 'stamp'
          ? 'cursor-cell'
          : 'cursor-crosshair';

  return (
    <div className="relative flex h-full min-h-[340px] w-full flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#05070a] shadow-[inset_0_1px_0_rgba(255,255,255,0.03),0_20px_50px_rgba(0,0,0,0.55)] lg:min-h-0">
      {/* Instrument top bar with tools & zoom */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 bg-[#0b0f14] px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-800 bg-[#070a0e] p-0.5">
            <button
              id="tool-draw"
              type="button"
              title="Draw / Toggle cells (D)"
              onClick={() => onToolModeChange('draw')}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                toolMode === 'draw'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Pencil className="h-3 w-3" />
              <span className="hidden sm:inline">Draw</span>
            </button>
            <button
              id="tool-stamp"
              type="button"
              title="Stamp preset pattern onto grid (P)"
              onClick={() => onToolModeChange('stamp')}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                toolMode === 'stamp'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              style={toolMode === 'stamp' ? { color: theme.swatch } : undefined}
            >
              <Stamp className="h-3 w-3" />
              <span className="hidden sm:inline">Stamp</span>
            </button>
            <button
              id="tool-pan"
              type="button"
              title="Pan view (or hold Shift + drag)"
              onClick={() => onToolModeChange('pan')}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                toolMode === 'pan'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Hand className="h-3 w-3" />
              <span className="hidden sm:inline">Pan</span>
            </button>
          </div>

          {toolMode === 'stamp' && (
            <button
              id="btn-rotate-stamp"
              type="button"
              title="Rotate stamp 90° clockwise (T)"
              onClick={onRotateStamp}
              className="flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#10161e] px-2 py-0.5 text-[10px] text-slate-200 transition-colors hover:border-slate-500"
            >
              <RotateCw className="h-3 w-3" style={{ color: theme.swatch }} />
              <span>{PATTERN_MAP[stampPatternId].shortName}</span>
              <span className="text-slate-500">{stampRotation * 90}°</span>
            </button>
          )}

          <span className="hidden text-slate-700 md:inline">|</span>
          <span className="hidden tabular-nums text-slate-400 md:inline">
            {dimensions.cols}×{dimensions.rows}
          </span>
          <span
            className="hidden text-[10px] md:inline"
            style={{
              color: boundaryMode === 'wrap' ? theme.swatch : '#f5b942',
            }}
          >
            {boundaryMode === 'wrap' ? 'WRAP' : 'WALLS'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-800 bg-[#070a0e] p-0.5">
            <button
              id="btn-zoom-out"
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => applyZoom(cameraRef.current.zoom / 1.25)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              id="btn-zoom-reset"
              type="button"
              title="Reset zoom & pan to fit"
              onClick={resetCamera}
              className="min-w-[42px] px-1 text-center text-[10px] tabular-nums text-slate-300 hover:text-white"
            >
              {zoomPct}%
            </button>
            <button
              id="btn-zoom-in"
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => applyZoom(cameraRef.current.zoom * 1.25)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              id="btn-zoom-fit"
              type="button"
              aria-label="Fit board"
              title="Fit board to view"
              onClick={resetCamera}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          <button
            id="btn-export-png"
            type="button"
            aria-label="Export PNG snapshot"
            title="Download PNG snapshot of canvas"
            onClick={handleExportPng}
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#070a0e] px-1.5 py-1 text-[10px] text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            {snapshotSaved ? (
              <>
                <Check className="h-3 w-3" style={{ color: theme.swatch }} />
                <span className="hidden sm:inline" style={{ color: theme.swatch }}>Saved</span>
              </>
            ) : (
              <>
                <Camera className="h-3 w-3" />
                <span className="hidden sm:inline">PNG</span>
              </>
            )}
          </button>

          <button
            id="btn-share-link"
            type="button"
            aria-label="Copy shareable pattern link"
            title="Update URL and copy shareable pattern link"
            onClick={handleShare}
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#070a0e] px-1.5 py-1 text-[10px] text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            {shareCopied ? (
              <>
                <Check className="h-3 w-3" style={{ color: theme.swatch }} />
                <span className="hidden sm:inline" style={{ color: theme.swatch }}>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3 w-3" />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </button>

          <span
            id="canvas-cursor-coords"
            className="hidden min-w-[54px] text-right tabular-nums text-slate-300 sm:inline"
          >
            {hoverLabel ? `[${hoverLabel}]` : '[--,--]'}
          </span>
        </div>
      </div>

      {/* Canvas stage */}
      <div className="relative flex-1 overflow-hidden bg-[#05070a] p-1 sm:p-2">
        {/* Subtle corner reticle marks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 z-10 h-2.5 w-2.5 border-t border-l opacity-45"
          style={{ borderColor: theme.swatch }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-2 z-10 h-2.5 w-2.5 border-t border-r opacity-45"
          style={{ borderColor: theme.swatch }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-2 z-10 h-2.5 w-2.5 border-b border-l opacity-45"
          style={{ borderColor: theme.swatch }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 bottom-2 z-10 h-2.5 w-2.5 border-r border-b opacity-45"
          style={{ borderColor: theme.swatch }}
        />

        <div ref={containerRef} className="relative h-full w-full overflow-hidden">
          <canvas
            ref={canvasRef}
            id="life-canvas"
            role="img"
            aria-label="Interactive Conway's Game of Life simulation grid. Use Draw, Stamp, or Pan tools."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endInteraction}
            onPointerCancel={endInteraction}
            onPointerLeave={handlePointerLeave}
            onDoubleClick={toolMode === 'pan' ? resetCamera : undefined}
            className={`absolute inset-0 block h-full w-full touch-none select-none ${cursorClass}`}
          />
        </div>
      </div>
    </div>
  );
}
