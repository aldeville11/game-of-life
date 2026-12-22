import { describe, expect, it } from 'vitest';
import { PATTERN_MAP } from './patterns.ts';
import { buildShareUrl, decodeShareHash, encodeShareHash } from './shareUrl.ts';
import { createGridBuffer, stampPattern } from './simulation.ts';

function normalize(cells: ReadonlyArray<readonly [number, number]>): string[] {
  return [...cells].map(([x, y]) => `${x},${y}`).sort();
}

describe('Shareable URL hash codec', () => {
  it('round-trips Gosper Glider Gun with built-in rule and settings', () => {
    const cols = 75;
    const rows = 75;
    const grid = createGridBuffer(cols, rows);
    stampPattern(grid, cols, rows, PATTERN_MAP['gosper-gun'].cells, { clearFirst: true });

    const { url, hash } = buildShareUrl(
      grid,
      {
        cols,
        rows,
        ruleNotation: 'B3/S23',
        boundaryMode: 'wrap',
        themeId: 'amber',
        speedFps: 24,
      },
      'https://conway-life.cloud.run/',
    );

    expect(url.startsWith('https://conway-life.cloud.run/#s=')).toBe(true);
    const decoded = decodeShareHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.cols).toBe(75);
    expect(decoded?.rows).toBe(75);
    expect(decoded?.ruleNotation).toBe('B3/S23');
    expect(decoded?.boundaryMode).toBe('wrap');
    expect(decoded?.themeId).toBe('amber');
    expect(decoded?.speedFps).toBe(24);
    expect(normalize(decoded?.cells ?? [])).toEqual(
      normalize(PATTERN_MAP['gosper-gun'].cells),
    );
  });

  it('preserves custom B/S rules and bounded mode', () => {
    const cols = 50;
    const rows = 50;
    const grid = createGridBuffer(cols, rows);
    stampPattern(grid, cols, rows, PATTERN_MAP.glider.cells, { clearFirst: true });

    const hash = encodeShareHash(grid, {
      cols,
      rows,
      ruleNotation: '245/368',
      boundaryMode: 'bounded',
      themeId: 'ice',
      speedFps: 12,
    });

    const decoded = decodeShareHash(hash);
    expect(decoded?.ruleNotation).toBe('B368/S245');
    expect(decoded?.boundaryMode).toBe('bounded');
    expect(decoded?.themeId).toBe('ice');
    expect(decoded?.speedFps).toBe(12);
    expect(normalize(decoded?.cells ?? [])).toEqual(normalize(PATTERN_MAP.glider.cells));
  });

  it('returns null gracefully for empty, unrelated, or malformed hashes', () => {
    expect(decodeShareHash('')).toBeNull();
    expect(decodeShareHash('#other=123')).toBeNull();
    expect(decodeShareHash('#s=')).toBeNull();
    expect(decodeShareHash('#s=not-valid-base64!!!')).toBeNull();
  });

  it('handles an empty grid cleanly', () => {
    const grid = createGridBuffer(50, 50);
    const hash = encodeShareHash(grid, {
      cols: 50,
      rows: 50,
      ruleNotation: 'B3/S23',
      boundaryMode: 'wrap',
      themeId: 'mint',
      speedFps: 18,
    });
    const decoded = decodeShareHash(hash);
    expect(decoded?.cells).toEqual([]);
  });
});
