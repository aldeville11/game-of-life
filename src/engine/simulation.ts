import type { BoundaryMode } from '../types/life.ts';
import type { RuleDefinition } from './rules.ts';

/**
 * Result returned by advancing one generation.
 */
export interface StepResult {
  population: number;
  changed: boolean;
}

/**
 * Creates a zero-initialized Uint8Array buffer for a cols x rows grid.
 */
export function createGridBuffer(cols: number, rows: number): Uint8Array {
  return new Uint8Array(cols * rows);
}

/**
 * Returns the flat buffer index for (col, row).
 */
export function getCellIndex(col: number, row: number, cols: number): number {
  return row * cols + col;
}

/**
 * Reads a single cell value (0 or 1), respecting bounds.
 */
export function getCell(
  grid: Uint8Array,
  col: number,
  row: number,
  cols: number,
  rows: number,
): 0 | 1 {
  if (col < 0 || col >= cols || row < 0 || row >= rows) {
    return 0;
  }
  return grid[row * cols + col] ? 1 : 0;
}

/**
 * Sets a cell's state and optionally updates its age buffer.
 */
export function setCell(
  grid: Uint8Array,
  col: number,
  row: number,
  cols: number,
  rows: number,
  alive: boolean,
  age?: Uint8Array,
): boolean {
  if (col < 0 || col >= cols || row < 0 || row >= rows) {
    return false;
  }
  const idx = row * cols + col;
  const nextVal = alive ? 1 : 0;
  const prevVal = grid[idx] ? 1 : 0;
  grid[idx] = nextVal;
  if (age) {
    age[idx] = alive ? Math.max(1, age[idx]) : 0;
  }
  return prevVal !== nextVal;
}

/**
 * Counts live cells in a grid buffer.
 */
export function countPopulation(grid: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) {
      count++;
    }
  }
  return count;
}

/**
 * Counts the 8 Moore neighbors of (col, row).
 */
export function countNeighbors(
  grid: Uint8Array,
  col: number,
  row: number,
  cols: number,
  rows: number,
  boundaryMode: BoundaryMode,
): number {
  let neighbors = 0;

  if (boundaryMode === 'wrap') {
    const prevRow = (row === 0 ? rows - 1 : row - 1) * cols;
    const currRow = row * cols;
    const nextRow = (row === rows - 1 ? 0 : row + 1) * cols;

    const prevCol = col === 0 ? cols - 1 : col - 1;
    const nextCol = col === cols - 1 ? 0 : col + 1;

    neighbors =
      grid[prevRow + prevCol] +
      grid[prevRow + col] +
      grid[prevRow + nextCol] +
      grid[currRow + prevCol] +
      grid[currRow + nextCol] +
      grid[nextRow + prevCol] +
      grid[nextRow + col] +
      grid[nextRow + nextCol];
  } else {
    const rowStart = row > 0 ? row - 1 : 0;
    const rowEnd = row < rows - 1 ? row + 1 : rows - 1;
    const colStart = col > 0 ? col - 1 : 0;
    const colEnd = col < cols - 1 ? col + 1 : cols - 1;

    for (let r = rowStart; r <= rowEnd; r++) {
      const offset = r * cols;
      for (let c = colStart; c <= colEnd; c++) {
        if (r === row && c === col) continue;
        neighbors += grid[offset + c];
      }
    }
  }

  return neighbors;
}

/**
 * Advances Conway's Game of Life (B3/S23) by one generation from `current` into `next`.
 * Hot loop avoids allocations, per-cell function calls, and modulo arithmetic for 60 FPS on large grids.
 *
 * Optionally updates:
 * - `age`: increments age of living cells (capped at 255) and clears age of dead cells.
 * - `trails`: sets recently died cells to 255 and decays dead trails toward 0.
 */
export function stepGeneration(
  current: Uint8Array,
  next: Uint8Array,
  cols: number,
  rows: number,
  boundaryMode: BoundaryMode,
  age?: Uint8Array,
  trails?: Uint8Array,
  rule?: Pick<RuleDefinition, 'birth' | 'survive'>,
): StepResult {
  let population = 0;
  let changed = false;
  const birth = rule?.birth;
  const survive = rule?.survive;

  if (boundaryMode === 'wrap') {
    for (let r = 0; r < rows; r++) {
      const prevRow = (r === 0 ? rows - 1 : r - 1) * cols;
      const currRow = r * cols;
      const nextRow = (r === rows - 1 ? 0 : r + 1) * cols;

      for (let c = 0; c < cols; c++) {
        const prevCol = c === 0 ? cols - 1 : c - 1;
        const nextCol = c === cols - 1 ? 0 : c + 1;

        const neighbors =
          current[prevRow + prevCol] +
          current[prevRow + c] +
          current[prevRow + nextCol] +
          current[currRow + prevCol] +
          current[currRow + nextCol] +
          current[nextRow + prevCol] +
          current[nextRow + c] +
          current[nextRow + nextCol];

        const idx = currRow + c;
        const alive = current[idx];
        const nextAlive =
          birth && survive
            ? alive === 1
              ? survive[neighbors]
              : birth[neighbors]
            : alive === 1
              ? neighbors === 2 || neighbors === 3
                ? 1
                : 0
              : neighbors === 3
                ? 1
                : 0;

        next[idx] = nextAlive;
        if (nextAlive === 1) {
          population++;
          if (age) {
            const nextAge = age[idx] < 255 ? age[idx] + 1 : 255;
            age[idx] = nextAge;
          }
          if (trails) {
            trails[idx] = 0;
          }
        } else {
          if (age) {
            age[idx] = 0;
          }
          if (trails) {
            if (alive === 1) {
              trails[idx] = 220;
            } else if (trails[idx] > 0) {
              const decayed = trails[idx] - 28;
              trails[idx] = decayed > 0 ? decayed : 0;
            }
          }
        }
        if (nextAlive !== alive) {
          changed = true;
        }
      }
    }
  } else {
    for (let r = 0; r < rows; r++) {
      const hasUp = r > 0;
      const hasDown = r < rows - 1;
      const prevRow = (r - 1) * cols;
      const currRow = r * cols;
      const nextRow = (r + 1) * cols;

      for (let c = 0; c < cols; c++) {
        const hasLeft = c > 0;
        const hasRight = c < cols - 1;
        let neighbors = 0;

        if (hasUp) {
          if (hasLeft) neighbors += current[prevRow + c - 1];
          neighbors += current[prevRow + c];
          if (hasRight) neighbors += current[prevRow + c + 1];
        }
        if (hasLeft) neighbors += current[currRow + c - 1];
        if (hasRight) neighbors += current[currRow + c + 1];
        if (hasDown) {
          if (hasLeft) neighbors += current[nextRow + c - 1];
          neighbors += current[nextRow + c];
          if (hasRight) neighbors += current[nextRow + c + 1];
        }

        const idx = currRow + c;
        const alive = current[idx];
        const nextAlive =
          birth && survive
            ? alive === 1
              ? survive[neighbors]
              : birth[neighbors]
            : alive === 1
              ? neighbors === 2 || neighbors === 3
                ? 1
                : 0
              : neighbors === 3
                ? 1
                : 0;

        next[idx] = nextAlive;
        if (nextAlive === 1) {
          population++;
          if (age) {
            const nextAge = age[idx] < 255 ? age[idx] + 1 : 255;
            age[idx] = nextAge;
          }
          if (trails) {
            trails[idx] = 0;
          }
        } else {
          if (age) {
            age[idx] = 0;
          }
          if (trails) {
            if (alive === 1) {
              trails[idx] = 220;
            } else if (trails[idx] > 0) {
              const decayed = trails[idx] - 28;
              trails[idx] = decayed > 0 ? decayed : 0;
            }
          }
        }
        if (nextAlive !== alive) {
          changed = true;
        }
      }
    }
  }

  return { population, changed };
}

/**
 * Fills a grid with random live cells at the given density (0..1).
 * Returns the resulting live cell population.
 */
export function randomizeGrid(
  grid: Uint8Array,
  density: number,
  age?: Uint8Array,
  trails?: Uint8Array,
  randomFn: () => number = Math.random,
): number {
  const clamped = Math.max(0, Math.min(1, density));
  let population = 0;

  for (let i = 0; i < grid.length; i++) {
    const alive = randomFn() < clamped ? 1 : 0;
    grid[i] = alive;
    if (age) age[i] = alive ? 1 : 0;
    if (trails) trails[i] = 0;
    population += alive;
  }

  return population;
}

/**
 * Clears grid, optional age, and optional trail buffers.
 */
export function clearGrid(
  grid: Uint8Array,
  age?: Uint8Array,
  trails?: Uint8Array,
): void {
  grid.fill(0);
  age?.fill(0);
  trails?.fill(0);
}

/**
 * Stamps a list of [col, row] pattern coordinates onto a cleared or existing grid,
 * centered by default when offsetCol/offsetRow are omitted.
 */
export function stampPattern(
  grid: Uint8Array,
  cols: number,
  rows: number,
  cells: ReadonlyArray<readonly [number, number]>,
  options?: {
    clearFirst?: boolean;
    offsetCol?: number;
    offsetRow?: number;
    age?: Uint8Array;
    trails?: Uint8Array;
  },
): number {
  if (options?.clearFirst) {
    clearGrid(grid, options.age, options.trails);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const [x, y] of cells) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  if (cells.length === 0) {
    return countPopulation(grid);
  }

  const patternWidth = maxX - minX + 1;
  const patternHeight = maxY - minY + 1;

  const baseCol =
    options?.offsetCol ?? Math.floor((cols - patternWidth) / 2) - minX;
  const baseRow =
    options?.offsetRow ?? Math.floor((rows - patternHeight) / 2) - minY;

  for (const [x, y] of cells) {
    const targetCol = baseCol + x;
    const targetRow = baseRow + y;
    if (targetCol >= 0 && targetCol < cols && targetRow >= 0 && targetRow < rows) {
      const idx = targetRow * cols + targetCol;
      grid[idx] = 1;
      if (options?.age) options.age[idx] = 1;
      if (options?.trails) options.trails[idx] = 0;
    }
  }

  return countPopulation(grid);
}

/**
 * Resizes a grid preserving the centered content where it overlaps.
 */
export function resizeGridBuffer(
  source: Uint8Array,
  srcCols: number,
  srcRows: number,
  dstCols: number,
  dstRows: number,
): Uint8Array {
  const target = createGridBuffer(dstCols, dstRows);
  const colShift = Math.floor((dstCols - srcCols) / 2);
  const rowShift = Math.floor((dstRows - srcRows) / 2);

  for (let r = 0; r < srcRows; r++) {
    const dstR = r + rowShift;
    if (dstR < 0 || dstR >= dstRows) continue;
    for (let c = 0; c < srcCols; c++) {
      const dstC = c + colShift;
      if (dstC < 0 || dstC >= dstCols) continue;
      target[dstR * dstCols + dstC] = source[r * srcCols + c];
    }
  }

  return target;
}
