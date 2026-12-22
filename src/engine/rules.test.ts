import { describe, expect, it } from 'vitest';
import {
  createCustomRule,
  findRuleIdByNotation,
  parseRuleNotation,
  resolveRule,
  RULE_MAP,
  RULES,
} from './rules.ts';
import { createGridBuffer, getCell, setCell, stepGeneration } from './simulation.ts';

describe('B/S Rule parser & presets', () => {
  it('parses B/S and S/B notations into lookup masks', () => {
    const highlife = parseRuleNotation('b36/s23');
    expect(highlife.normalized).toBe('B36/S23');
    expect(highlife.birth[3]).toBe(1);
    expect(highlife.birth[6]).toBe(1);
    expect(highlife.birth[2]).toBe(0);
    expect(highlife.survive[2]).toBe(1);
    expect(highlife.survive[3]).toBe(1);

    const legacy = parseRuleNotation('23/3');
    expect(legacy.normalized).toBe('B3/S23');
    expect(findRuleIdByNotation('23/3')).toBe('conway');
    expect(findRuleIdByNotation('B36/S23')).toBe('highlife');
    expect(findRuleIdByNotation('B1/S1')).toBeNull();
  });

  it('throws on empty or malformed rule strings', () => {
    expect(() => parseRuleNotation('')).toThrow(/empty/i);
    expect(() => parseRuleNotation('B9/S23')).toThrow(/Invalid rule/i);
    expect(() => parseRuleNotation('conway')).toThrow(/Invalid rule/i);
  });

  it('applies HighLife B36/S23 birth on 6 neighbors', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    const next = createGridBuffer(cols, rows);

    // Surround (2,2) with exactly 6 live neighbors
    const around: Array<[number, number]> = [
      [1, 1], [2, 1], [3, 1],
      [1, 2],         [3, 2],
      [1, 3],
    ];
    for (const [c, r] of around) setCell(grid, c, r, cols, rows, true);

    // Classic Conway keeps (2,2) dead
    stepGeneration(grid, next, cols, rows, 'bounded', undefined, undefined, RULE_MAP.conway);
    expect(getCell(next, 2, 2, cols, rows)).toBe(0);

    // HighLife births (2,2) on 6 neighbors
    stepGeneration(grid, next, cols, rows, 'bounded', undefined, undefined, RULE_MAP.highlife);
    expect(getCell(next, 2, 2, cols, rows)).toBe(1);
  });

  it('applies Seeds B2/S (all live cells die every generation, 2 neighbors birth)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    const next = createGridBuffer(cols, rows);

    setCell(grid, 1, 2, cols, rows, true);
    setCell(grid, 3, 2, cols, rows, true);

    stepGeneration(grid, next, cols, rows, 'bounded', undefined, undefined, RULE_MAP.seeds);
    expect(getCell(next, 1, 2, cols, rows)).toBe(0);
    expect(getCell(next, 3, 2, cols, rows)).toBe(0);
    // (2,1), (2,2), and (2,3) each touch both original cells -> born!
    expect(getCell(next, 2, 1, cols, rows)).toBe(1);
    expect(getCell(next, 2, 2, cols, rows)).toBe(1);
    expect(getCell(next, 2, 3, cols, rows)).toBe(1);
  });

  it('applies Maze B3/S12345 (survives with 4 neighbors where Conway kills)', () => {
    const cols = 5;
    const rows = 5;
    const grid = createGridBuffer(cols, rows);
    const next = createGridBuffer(cols, rows);

    setCell(grid, 2, 2, cols, rows, true);
    setCell(grid, 2, 1, cols, rows, true);
    setCell(grid, 2, 3, cols, rows, true);
    setCell(grid, 1, 2, cols, rows, true);
    setCell(grid, 3, 2, cols, rows, true);

    stepGeneration(grid, next, cols, rows, 'wrap', undefined, undefined, RULE_MAP.maze);
    expect(getCell(next, 2, 2, cols, rows)).toBe(1);

    expect(RULES.length).toBe(5);
  });

  it('builds and resolves custom B/S rules with safe fallback', () => {
    const custom = createCustomRule('245/368');
    expect(custom.name).toBe('Custom');
    expect(custom.notation).toBe('B368/S245');
    expect(custom.birth[3]).toBe(1);
    expect(custom.birth[6]).toBe(1);
    expect(custom.birth[8]).toBe(1);
    expect(custom.survive[2]).toBe(1);
    expect(custom.survive[4]).toBe(1);
    expect(custom.survive[5]).toBe(1);

    expect(resolveRule('custom', 'B368/S245').notation).toBe('B368/S245');
    expect(resolveRule('custom', 'invalid').notation).toBe('B3/S23');
    expect(resolveRule('highlife', 'B1/S1').notation).toBe('B36/S23');
  });
});
