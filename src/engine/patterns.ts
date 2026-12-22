import type { PatternDefinition, PatternId } from '../types/life.ts';

/**
 * Classic Conway's Game of Life patterns with verified [col, row] coordinates.
 */
export const PATTERNS: ReadonlyArray<PatternDefinition> = [
  {
    id: 'glider',
    name: 'Glider',
    shortName: 'Glider',
    category: 'Spaceship',
    period: 'P4 · c/4',
    description: 'Smallest diagonal spaceship; drifts one cell down-right every 4 ticks.',
    width: 3,
    height: 3,
    minCols: 20,
    minRows: 20,
    cells: [
      [1, 0],
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
  },
  {
    id: 'lwss',
    name: 'Lightweight Spaceship',
    shortName: 'LWSS',
    category: 'Spaceship',
    period: 'P4 · c/2',
    description: 'Orthogonal cruiser that glides horizontally across the grid.',
    width: 5,
    height: 4,
    minCols: 20,
    minRows: 20,
    cells: [
      [1, 0],
      [4, 0],
      [0, 1],
      [0, 2],
      [4, 2],
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
  },
  {
    id: 'gosper-gun',
    name: 'Gosper Glider Gun',
    shortName: 'Glider Gun',
    category: 'Emitter',
    period: 'P30',
    description: 'First discovered finite pattern with infinite growth; fires a glider every 30 ticks.',
    width: 36,
    height: 9,
    minCols: 50,
    minRows: 40,
    cells: [
      [24, 0],
      [22, 1],
      [24, 1],
      [12, 2],
      [13, 2],
      [20, 2],
      [21, 2],
      [34, 2],
      [35, 2],
      [11, 3],
      [15, 3],
      [20, 3],
      [21, 3],
      [34, 3],
      [35, 3],
      [0, 4],
      [1, 4],
      [10, 4],
      [16, 4],
      [20, 4],
      [21, 4],
      [0, 5],
      [1, 5],
      [10, 5],
      [14, 5],
      [16, 5],
      [17, 5],
      [22, 5],
      [24, 5],
      [10, 6],
      [16, 6],
      [24, 6],
      [11, 7],
      [15, 7],
      [12, 8],
      [13, 8],
    ],
  },
  {
    id: 'pulsar',
    name: 'Pulsar',
    shortName: 'Pulsar',
    category: 'Oscillator',
    period: 'P3',
    description: 'Iconic symmetric oscillator cycling every 3 generations with 48 live cells.',
    width: 13,
    height: 13,
    minCols: 20,
    minRows: 20,
    cells: [
      // Top band
      [2, 0], [3, 0], [4, 0], [8, 0], [9, 0], [10, 0],
      // Upper vertical bars
      [0, 2], [5, 2], [7, 2], [12, 2],
      [0, 3], [5, 3], [7, 3], [12, 3],
      [0, 4], [5, 4], [7, 4], [12, 4],
      // Upper-mid band
      [2, 5], [3, 5], [4, 5], [8, 5], [9, 5], [10, 5],
      // Lower-mid band
      [2, 7], [3, 7], [4, 7], [8, 7], [9, 7], [10, 7],
      // Lower vertical bars
      [0, 8], [5, 8], [7, 8], [12, 8],
      [0, 9], [5, 9], [7, 9], [12, 9],
      [0, 10], [5, 10], [7, 10], [12, 10],
      // Bottom band
      [2, 12], [3, 12], [4, 12], [8, 12], [9, 12], [10, 12],
    ],
  },
];

export const PATTERN_MAP: Record<PatternId, PatternDefinition> = PATTERNS.reduce(
  (acc, pattern) => {
    acc[pattern.id] = pattern;
    return acc;
  },
  {} as Record<PatternId, PatternDefinition>,
);
