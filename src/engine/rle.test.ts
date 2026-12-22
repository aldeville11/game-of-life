import { describe, expect, it } from 'vitest';
import { PATTERN_MAP } from './patterns.ts';
import { decodeRLE, encodeRLE, getPatternBounds, rotatePatternCells } from './rle.ts';
import { createGridBuffer, stampPattern } from './simulation.ts';

function normalize(cells: ReadonlyArray<readonly [number, number]>): string[] {
  return [...cells].map(([x, y]) => `${x},${y}`).sort();
}

describe('RLE codec', () => {
  it('decodes standard Glider RLE with header and comments', () => {
    const sample = [
      '#N Glider',
      '#C Classic diagonal spaceship',
      'x = 3, y = 3, rule = B3/S23',
      'bo$2bo$3o!',
    ].join('\n');

    const decoded = decodeRLE(sample);
    expect(decoded.name).toBe('Glider');
    expect(decoded.comments).toEqual(['Classic diagonal spaceship']);
    expect(decoded.width).toBe(3);
    expect(decoded.height).toBe(3);
    expect(decoded.rule).toBe('B3/S23');
    expect(normalize(decoded.cells)).toEqual(normalize(PATTERN_MAP.glider.cells));
  });

  it('round-trips every preset pattern accurately', () => {
    for (const pattern of Object.values(PATTERN_MAP)) {
      const cols = 60;
      const rows = 40;
      const grid = createGridBuffer(cols, rows);
      stampPattern(grid, cols, rows, pattern.cells, { clearFirst: true });

      const rle = encodeRLE(grid, cols, rows, { name: pattern.name });
      const decoded = decodeRLE(rle);

      expect(decoded.name).toBe(pattern.name);
      expect(decoded.width).toBe(pattern.width);
      expect(decoded.height).toBe(pattern.height);
      expect(normalize(decoded.cells)).toEqual(normalize(pattern.cells));
    }
  });

  it('handles multi-row skips (e.g. 2$) and empty grids', () => {
    const empty = createGridBuffer(10, 10);
    const emptyRle = encodeRLE(empty, 10, 10);
    expect(emptyRle).toContain('x = 0, y = 0');
    expect(decodeRLE(emptyRle).cells).toEqual([]);

    const skipped = decodeRLE('x = 2, y = 4, rule = B3/S23\n2o3$2o!');
    expect(skipped.cells).toEqual([
      [0, 0],
      [1, 0],
      [0, 3],
      [1, 3],
    ]);
  });

  it('throws clear errors on empty or invalid RLE tokens', () => {
    expect(() => decodeRLE('   ')).toThrow(/empty/i);
    expect(() => decodeRLE('x = 3, y = 3\nbo?o!')).toThrow(/Unexpected RLE token/i);
  });
});

describe('Pattern rotation', () => {
  it('rotates a pattern 4x90° back to its original coordinates', () => {
    const lwss = PATTERN_MAP.lwss.cells;
    const rot1 = rotatePatternCells(lwss, 1);
    const rot2 = rotatePatternCells(lwss, 2);
    const rot3 = rotatePatternCells(lwss, 3);
    const rot4 = rotatePatternCells(rot1, 3);

    expect(getPatternBounds(rot1)).toEqual({ width: 4, height: 5 });
    expect(getPatternBounds(rot2)).toEqual({ width: 5, height: 4 });
    expect(getPatternBounds(rot3)).toEqual({ width: 4, height: 5 });
    expect(normalize(rot4)).toEqual(normalize(lwss));
  });
});
