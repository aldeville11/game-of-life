import { describe, expect, it } from 'vitest';
import { PATTERN_MAP } from './patterns.ts';
import {
  clearGrid,
  countNeighbors,
  countPopulation,
  createGridBuffer,
  getCell,
  randomizeGrid,
  resizeGridBuffer,
  setCell,
  stampPattern,
  stepGeneration,
} from './simulation.ts';

function runSteps(
  grid: Uint8Array,
  cols: number,
  rows: number,
  steps: number,
  boundaryMode: 'wrap' | 'bounded' = 'bounded',
): { grid: Uint8Array; population: number } {
  let current: Uint8Array = new Uint8Array(grid);
  let next: Uint8Array = createGridBuffer(cols, rows);
  let population = countPopulation(current);

  for (let i = 0; i < steps; i++) {
    const result = stepGeneration(current, next, cols, rows, boundaryMode);
    population = result.population;
    const tmp = current;
    current = next;
    next = tmp;
  }

  return { grid: current, population };
}

function getLiveCoords(grid: Uint8Array, cols: number, rows: number): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r * cols + c] === 1) {
        coords.push([c, r]);
      }
    }
  }
  return coords;
}

describe("Conway's Game of Life rules (B3/S23)", () => {
  it('kills a live cell with 0 or 1 neighbors (underpopulation)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    setCell(grid, 4, 4, cols, rows, true); // 0 neighbors
    setCell(grid, 0, 0, cols, rows, true); // 1 neighbor
    setCell(grid, 0, 1, cols, rows, true); // 1 neighbor

    const { grid: next, population } = runSteps(grid, cols, rows, 1, 'bounded');
    expect(population).toBe(0);
    expect(getCell(next, 4, 4, cols, rows)).toBe(0);
    expect(getCell(next, 0, 0, cols, rows)).toBe(0);
    expect(getCell(next, 0, 1, cols, rows)).toBe(0);
  });

  it('keeps a live cell alive with 2 or 3 neighbors (survival)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    // Horizontal blinker: center has 2 neighbors
    setCell(grid, 1, 2, cols, rows, true);
    setCell(grid, 2, 2, cols, rows, true);
    setCell(grid, 3, 2, cols, rows, true);

    const { grid: after1 } = runSteps(grid, cols, rows, 1, 'bounded');
    expect(getCell(after1, 2, 2, cols, rows)).toBe(1);
    expect(getCell(after1, 2, 1, cols, rows)).toBe(1);
    expect(getCell(after1, 2, 3, cols, rows)).toBe(1);

    // Block: every cell has 3 neighbors
    const block = createGridBuffer(cols, rows);
    setCell(block, 1, 1, cols, rows, true);
    setCell(block, 2, 1, cols, rows, true);
    setCell(block, 1, 2, cols, rows, true);
    setCell(block, 2, 2, cols, rows, true);

    const { grid: nextBlock, population } = runSteps(block, cols, rows, 5, 'bounded');
    expect(population).toBe(4);
    expect(getLiveCoords(nextBlock, cols, rows)).toEqual(getLiveCoords(block, cols, rows));
  });

  it('kills a live cell with 4 or more neighbors (overpopulation)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    // Plus shape: center cell (2,2) has 4 orthogonal neighbors
    setCell(grid, 2, 2, cols, rows, true);
    setCell(grid, 2, 1, cols, rows, true);
    setCell(grid, 2, 3, cols, rows, true);
    setCell(grid, 1, 2, cols, rows, true);
    setCell(grid, 3, 2, cols, rows, true);

    const { grid: next } = runSteps(grid, cols, rows, 1, 'bounded');
    expect(getCell(next, 2, 2, cols, rows)).toBe(0);
    // The 4 diagonal corners each have 3 neighbors so they become alive
    expect(getCell(next, 1, 1, cols, rows)).toBe(1);
    expect(getCell(next, 3, 1, cols, rows)).toBe(1);
    expect(getCell(next, 1, 3, cols, rows)).toBe(1);
    expect(getCell(next, 3, 3, cols, rows)).toBe(1);
  });

  it('births a dead cell with exactly 3 neighbors (reproduction)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    setCell(grid, 1, 1, cols, rows, true);
    setCell(grid, 2, 1, cols, rows, true);
    setCell(grid, 1, 2, cols, rows, true);

    expect(countNeighbors(grid, 2, 2, cols, rows, 'bounded')).toBe(3);
    const { grid: next } = runSteps(grid, cols, rows, 1, 'bounded');
    expect(getCell(next, 2, 2, cols, rows)).toBe(1);
  });

  it('reports changed = false for a stable still life', () => {
    const cols = 4;
    const rows = 4;
    const current = createGridBuffer(cols, rows);
    const next = createGridBuffer(cols, rows);
    setCell(current, 1, 1, cols, rows, true);
    setCell(current, 2, 1, cols, rows, true);
    setCell(current, 1, 2, cols, rows, true);
    setCell(current, 2, 2, cols, rows, true);

    const result = stepGeneration(current, next, cols, rows, 'bounded');
    expect(result.changed).toBe(false);
    expect(result.population).toBe(4);
  });
});

describe('Boundary modes (wrap vs bounded)', () => {
  it('wraps neighbor counts across edges in toroidal mode', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    setCell(grid, 0, 0, cols, rows, true);
    setCell(grid, 4, 0, cols, rows, true);
    setCell(grid, 0, 4, cols, rows, true);

    // (4,4) touches (0,0), (4,0), and (0,4) when wrapping
    expect(countNeighbors(grid, 4, 4, cols, rows, 'wrap')).toBe(3);
    expect(countNeighbors(grid, 4, 4, cols, rows, 'bounded')).toBe(0);

    const wrapped = runSteps(grid, cols, rows, 1, 'wrap');
    expect(getCell(wrapped.grid, 4, 4, cols, rows)).toBe(1);

    const bounded = runSteps(grid, cols, rows, 1, 'bounded');
    expect(getCell(bounded.grid, 4, 4, cols, rows)).toBe(0);
  });
});

describe('Classic preset patterns', () => {
  it('moves Glider by (+1, +1) every 4 generations', () => {
    const cols = 20;
    const rows = 20;
    const grid = createGridBuffer(cols, rows);
    stampPattern(grid, cols, rows, PATTERN_MAP.glider.cells, {
      clearFirst: true,
      offsetCol: 4,
      offsetRow: 4,
    });

    const initial = getLiveCoords(grid, cols, rows);
    expect(initial).toHaveLength(5);

    const { grid: after4, population } = runSteps(grid, cols, rows, 4, 'bounded');
    expect(population).toBe(5);
    const shifted = getLiveCoords(after4, cols, rows);
    expect(shifted).toEqual(initial.map(([c, r]) => [c + 1, r + 1]));
  });

  it('moves Lightweight Spaceship (LWSS) horizontally by 2 cells every 4 generations', () => {
    const cols = 30;
    const rows = 20;
    const grid = createGridBuffer(cols, rows);
    stampPattern(grid, cols, rows, PATTERN_MAP.lwss.cells, {
      clearFirst: true,
      offsetCol: 10,
      offsetRow: 8,
    });

    const initial = getLiveCoords(grid, cols, rows);
    expect(initial).toHaveLength(9);

    const { grid: after4, population } = runSteps(grid, cols, rows, 4, 'bounded');
    expect(population).toBe(9);
    const moved = getLiveCoords(after4, cols, rows);
    expect(moved).toEqual(initial.map(([c, r]) => [c - 2, r]));
  });

  it('oscillates Pulsar with exact period 3 and 48 live cells', () => {
    const cols = 25;
    const rows = 25;
    const grid = createGridBuffer(cols, rows);
    const pop = stampPattern(grid, cols, rows, PATTERN_MAP.pulsar.cells, {
      clearFirst: true,
    });
    expect(pop).toBe(48);

    const initial = getLiveCoords(grid, cols, rows);
    const after1 = runSteps(grid, cols, rows, 1, 'bounded');
    expect(getLiveCoords(after1.grid, cols, rows)).not.toEqual(initial);

    const after2 = runSteps(grid, cols, rows, 2, 'bounded');
    expect(getLiveCoords(after2.grid, cols, rows)).not.toEqual(initial);

    const after3 = runSteps(grid, cols, rows, 3, 'bounded');
    expect(after3.population).toBe(48);
    expect(getLiveCoords(after3.grid, cols, rows)).toEqual(initial);
  });

  it('emits gliders from Gosper Glider Gun every 30 generations', () => {
    const cols = 60;
    const rows = 40;
    const grid = createGridBuffer(cols, rows);
    const initialPop = stampPattern(grid, cols, rows, PATTERN_MAP['gosper-gun'].cells, {
      clearFirst: true,
      offsetCol: 5,
      offsetRow: 5,
    });
    expect(initialPop).toBe(36);

    const after30 = runSteps(grid, cols, rows, 30, 'bounded');
    const after60 = runSteps(grid, cols, rows, 60, 'bounded');

    // Original gun (36) + 1 emitted glider (5) = 41 at gen 30; +2 gliders = 46 at gen 60
    expect(after30.population).toBe(41);
    expect(after60.population).toBe(46);
  });
});

describe('Buffer helpers & age/trail tracking', () => {
  it('increments cell age for survivors and decays trails on cell death', () => {
    const cols = 5;
    const rows = 5;
    const current = createGridBuffer(cols, rows);
    const next = createGridBuffer(cols, rows);
    const age = createGridBuffer(cols, rows);
    const trails = createGridBuffer(cols, rows);

    // Blinker: (1,2), (2,2), (3,2)
    setCell(current, 1, 2, cols, rows, true, age);
    setCell(current, 2, 2, cols, rows, true, age);
    setCell(current, 3, 2, cols, rows, true, age);

    stepGeneration(current, next, cols, rows, 'bounded', age, trails);
    // Center survived -> age 2, trail 0
    expect(age[2 * cols + 2]).toBe(2);
    expect(trails[2 * cols + 2]).toBe(0);
    // (1,2) died -> age 0, trail set to 220
    expect(age[2 * cols + 1]).toBe(0);
    expect(trails[2 * cols + 1]).toBe(220);

    // Step again so (1,2) is reborn, wait test decay by clearing a cell
    const empty = createGridBuffer(cols, rows);
    const out = createGridBuffer(cols, rows);
    stepGeneration(empty, out, cols, rows, 'bounded', age, trails);
    expect(trails[2 * cols + 1]).toBe(192);
  });

  it('clears, randomizes, and resizes grids preserving center content', () => {
    const cols = 6;
    const rows = 6;
    const grid = createGridBuffer(cols, rows);
    const deterministic = () => 0.1;
    const filledPop = randomizeGrid(grid, 0.5, undefined, undefined, deterministic);
    expect(filledPop).toBe(36);

    clearGrid(grid);
    expect(countPopulation(grid)).toBe(0);

    setCell(grid, 3, 3, cols, rows, true);
    const grown = resizeGridBuffer(grid, 6, 6, 10, 10);
    expect(countPopulation(grown)).toBe(1);
    expect(getCell(grown, 5, 5, 10, 10)).toBe(1);

    const shrunk = resizeGridBuffer(grown, 10, 10, 4, 4);
    expect(countPopulation(shrunk)).toBe(1);
    expect(getCell(shrunk, 2, 2, 4, 4)).toBe(1);
  });
});
