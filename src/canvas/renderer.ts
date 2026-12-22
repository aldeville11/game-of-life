import type { CameraState, CellCoord, RenderOptions } from '../types/life.ts';
import { THEMES } from '../types/life.ts';

const BG_COLOR = '#070a0e';
const GRID_LINE_COLOR = 'rgba(110, 145, 170, 0.11)';
const MAJOR_GRID_LINE_COLOR = 'rgba(110, 165, 190, 0.18)';

export interface GridViewport {
  width: number;
  height: number;
  cellWidth: number;
  cellHeight: number;
  offsetX: number;
  offsetY: number;
  boardWidth: number;
  boardHeight: number;
}

const DEFAULT_CAMERA: CameraState = { zoom: 1, panX: 0, panY: 0 };

/**
 * Computes square-cell centered viewport geometry with optional camera zoom & pan.
 */
export function computeGridViewport(
  cssWidth: number,
  cssHeight: number,
  cols: number,
  rows: number,
  camera: CameraState = DEFAULT_CAMERA,
): GridViewport {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const baseCellSize = Math.min(safeW / cols, safeH / rows);
  const cellSize = baseCellSize * Math.max(0.25, camera.zoom);
  const boardWidth = cellSize * cols;
  const boardHeight = cellSize * rows;
  const offsetX = Math.floor((safeW - boardWidth) / 2 + camera.panX);
  const offsetY = Math.floor((safeH - boardHeight) / 2 + camera.panY);

  return {
    width: safeW,
    height: safeH,
    cellWidth: cellSize,
    cellHeight: cellSize,
    offsetX,
    offsetY,
    boardWidth,
    boardHeight,
  };
}

/**
 * Maps a canvas-local pointer position (CSS pixels) to a grid cell coordinate.
 */
export function pointToCell(
  localX: number,
  localY: number,
  viewport: GridViewport,
  cols: number,
  rows: number,
): CellCoord | null {
  const x = localX - viewport.offsetX;
  const y = localY - viewport.offsetY;
  if (x < 0 || y < 0 || x >= viewport.boardWidth || y >= viewport.boardHeight) {
    return null;
  }
  const col = Math.floor(x / viewport.cellWidth);
  const row = Math.floor(y / viewport.cellHeight);
  if (col < 0 || col >= cols || row < 0 || row >= rows) {
    return null;
  }
  return { col, row };
}

/**
 * High-performance Canvas 2D renderer with cached grid layer, themes,
 * zoom/pan viewport support, and stamp ghost previews.
 */
export class LifeCanvasRenderer {
  private gridCacheCanvas: HTMLCanvasElement | null = null;
  private cacheKey = '';

  private ensureGridCache(
    viewport: GridViewport,
    cols: number,
    rows: number,
    dpr: number,
    showGrid: boolean,
  ): HTMLCanvasElement | null {
    const pixelW = Math.max(1, Math.round(viewport.width * dpr));
    const pixelH = Math.max(1, Math.round(viewport.height * dpr));
    const nextKey = `${pixelW}x${pixelH}:${cols}x${rows}:${showGrid ? 1 : 0}:${viewport.offsetX}:${viewport.offsetY}:${viewport.cellWidth.toFixed(3)}`;

    if (this.gridCacheCanvas && this.cacheKey === nextKey) {
      return this.gridCacheCanvas;
    }

    if (typeof document === 'undefined') {
      return null;
    }

    const offscreen = this.gridCacheCanvas ?? document.createElement('canvas');
    offscreen.width = pixelW;
    offscreen.height = pixelH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    // Clip grid lines cleanly to visible canvas
    const visLeft = Math.max(0, viewport.offsetX);
    const visTop = Math.max(0, viewport.offsetY);
    const visRight = Math.min(viewport.width, viewport.offsetX + viewport.boardWidth);
    const visBottom = Math.min(viewport.height, viewport.offsetY + viewport.boardHeight);

    if (visRight <= visLeft || visBottom <= visTop) {
      this.gridCacheCanvas = offscreen;
      this.cacheKey = nextKey;
      return offscreen;
    }

    // Active board surface slightly brighter than outer letterbox margin
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(visLeft, visTop, visRight - visLeft, visBottom - visTop);

    if (showGrid && viewport.cellWidth >= 3.2) {
      ctx.lineWidth = 1;

      const firstCol = Math.max(0, Math.floor((visLeft - viewport.offsetX) / viewport.cellWidth));
      const lastCol = Math.min(cols, Math.ceil((visRight - viewport.offsetX) / viewport.cellWidth));
      const firstRow = Math.max(0, Math.floor((visTop - viewport.offsetY) / viewport.cellHeight));
      const lastRow = Math.min(rows, Math.ceil((visBottom - viewport.offsetY) / viewport.cellHeight));

      // Minor grid lines
      ctx.strokeStyle = GRID_LINE_COLOR;
      ctx.beginPath();
      for (let c = firstCol; c <= lastCol; c++) {
        if (c % 10 === 0) continue;
        const x = Math.round(viewport.offsetX + c * viewport.cellWidth) + 0.5;
        ctx.moveTo(x, visTop);
        ctx.lineTo(x, visBottom);
      }
      for (let r = firstRow; r <= lastRow; r++) {
        if (r % 10 === 0) continue;
        const y = Math.round(viewport.offsetY + r * viewport.cellHeight) + 0.5;
        ctx.moveTo(visLeft, y);
        ctx.lineTo(visRight, y);
      }
      ctx.stroke();

      // Major 10-cell reticle lines
      ctx.strokeStyle = MAJOR_GRID_LINE_COLOR;
      ctx.beginPath();
      for (let c = firstCol; c <= lastCol; c++) {
        if (c % 10 !== 0) continue;
        const x = Math.round(viewport.offsetX + c * viewport.cellWidth) + 0.5;
        ctx.moveTo(x, visTop);
        ctx.lineTo(x, visBottom);
      }
      for (let r = firstRow; r <= lastRow; r++) {
        if (r % 10 !== 0) continue;
        const y = Math.round(viewport.offsetY + r * viewport.cellHeight) + 0.5;
        ctx.moveTo(visLeft, y);
        ctx.lineTo(visRight, y);
      }
      ctx.stroke();
    }

    this.gridCacheCanvas = offscreen;
    this.cacheKey = nextKey;
    return offscreen;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewport: GridViewport,
    dpr: number,
    grid: Uint8Array,
    age: Uint8Array,
    trails: Uint8Array,
    cols: number,
    rows: number,
    options: RenderOptions,
  ): void {
    const theme = THEMES[options.themeId];
    const cache = this.ensureGridCache(viewport, cols, rows, dpr, options.showGrid);
    if (cache) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cache, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = BG_COLOR;
      ctx.fillRect(0, 0, viewport.width, viewport.height);
    }

    const cw = viewport.cellWidth;
    const ch = viewport.cellHeight;
    const ox = viewport.offsetX;
    const oy = viewport.offsetY;
    const gap = cw >= 9 ? 1.4 : cw >= 5 ? 0.9 : cw >= 3.2 ? 0.45 : 0;
    const drawW = Math.max(1, cw - gap * 2);
    const drawH = Math.max(1, ch - gap * 2);

    // Visible cell range culling for smooth zoomed rendering
    const startCol = Math.max(0, Math.floor(-ox / cw) - 1);
    const endCol = Math.min(cols - 1, Math.ceil((viewport.width - ox) / cw) + 1);
    const startRow = Math.max(0, Math.floor(-oy / ch) - 1);
    const endRow = Math.min(rows - 1, Math.ceil((viewport.height - oy) / ch) + 1);

    // 1. Optional phosphor trails rendered in 4 intensity buckets
    if (options.showTrails && startRow <= endRow && startCol <= endCol) {
      for (let bucket = 0; bucket < theme.trailStyles.length; bucket++) {
        const minTrail = bucket * 55 + 1;
        const maxTrail = bucket === theme.trailStyles.length - 1 ? 255 : (bucket + 1) * 55;
        ctx.fillStyle = theme.trailStyles[bucket];
        for (let r = startRow; r <= endRow; r++) {
          const rowOffset = r * cols;
          const y = oy + r * ch + gap;
          for (let c = startCol; c <= endCol; c++) {
            const idx = rowOffset + c;
            if (grid[idx] !== 0) continue;
            const t = trails[idx];
            if (t >= minTrail && t <= maxTrail) {
              ctx.fillRect(ox + c * cw + gap, y, drawW, drawH);
            }
          }
        }
      }
    }

    // 2. Living cells rendered in quantized age buckets (or single fast pass)
    if (startRow <= endRow && startCol <= endCol) {
      if (options.colorByAge) {
        for (let bucket = 0; bucket < theme.ageBuckets.length; bucket++) {
          ctx.fillStyle = theme.ageBuckets[bucket];
          for (let r = startRow; r <= endRow; r++) {
            const rowOffset = r * cols;
            const y = oy + r * ch + gap;
            for (let c = startCol; c <= endCol; c++) {
              const idx = rowOffset + c;
              if (grid[idx] === 0) continue;
              const cellAge = age[idx];
              let cellBucket = 4;
              if (cellAge <= 1) cellBucket = 0;
              else if (cellAge <= 4) cellBucket = 1;
              else if (cellAge <= 12) cellBucket = 2;
              else if (cellAge <= 30) cellBucket = 3;

              if (cellBucket === bucket) {
                ctx.fillRect(ox + c * cw + gap, y, drawW, drawH);
              }
            }
          }
        }
      } else {
        ctx.fillStyle = theme.cellUniform;
        for (let r = startRow; r <= endRow; r++) {
          const rowOffset = r * cols;
          const y = oy + r * ch + gap;
          for (let c = startCol; c <= endCol; c++) {
            if (grid[rowOffset + c] !== 0) {
              ctx.fillRect(ox + c * cw + gap, y, drawW, drawH);
            }
          }
        }
      }
    }

    // 3. Subtle boundary frame indicating toroidal wrap vs solid walls
    ctx.strokeStyle =
      options.boundaryMode === 'wrap'
        ? theme.wrapBorder
        : 'rgba(245, 185, 66, 0.45)';
    ctx.lineWidth = options.boundaryMode === 'wrap' ? 1 : 1.5;
    if (options.boundaryMode === 'wrap') {
      ctx.setLineDash([6, 6]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.strokeRect(
      Math.floor(ox) + 0.5,
      Math.floor(oy) + 0.5,
      Math.ceil(viewport.boardWidth) - 1,
      Math.ceil(viewport.boardHeight) - 1,
    );
    ctx.setLineDash([]);

    // 4. Pattern Stamp Ghost Preview OR single-cell hover reticle
    if (options.ghostPreview && options.ghostPreview.cells.length > 0) {
      const { cells, anchorCol, anchorRow } = options.ghostPreview;
      ctx.fillStyle = theme.ghostFill;
      ctx.strokeStyle = theme.ghostStroke;
      ctx.lineWidth = Math.max(0.75, Math.min(1.4, cw * 0.1));

      for (const [dx, dy] of cells) {
        const c = anchorCol + dx;
        const r = anchorRow + dy;
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        const gx = ox + c * cw + gap;
        const gy = oy + r * ch + gap;
        ctx.fillRect(gx, gy, drawW, drawH);
        if (cw >= 5) {
          ctx.strokeRect(gx, gy, drawW, drawH);
        }
      }
    } else if (options.hoverCell) {
      const { col, row } = options.hoverCell;
      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        const hx = ox + col * cw;
        const hy = oy + row * ch;
        const alive = grid[row * cols + col] === 1;
        ctx.fillStyle = alive
          ? 'rgba(245, 185, 66, 0.22)'
          : theme.hoverEmptyFill;
        ctx.fillRect(hx, hy, cw, ch);
        ctx.strokeStyle = alive
          ? 'rgba(245, 185, 66, 0.85)'
          : theme.hoverEmptyStroke;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(hx + 0.5, hy + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
      }
    }
  }
}
