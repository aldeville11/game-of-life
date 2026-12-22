import type { RotationQuarter } from '../types/life.ts';

export interface DecodedRLE {
  name?: string;
  comments: string[];
  width: number;
  height: number;
  rule: string;
  cells: Array<[number, number]>;
}

/**
 * Rotates a pattern's [col, row] cells clockwise by `quarters * 90°`,
 * normalizing the result so its minimum x and y coordinates start at (0, 0).
 */
export function rotatePatternCells(
  cells: ReadonlyArray<readonly [number, number]>,
  quarters: RotationQuarter,
): Array<[number, number]> {
  if (cells.length === 0) return [];
  const steps = ((quarters % 4) + 4) % 4;

  let transformed: Array<[number, number]> = cells.map(([x, y]) => [x, y]);
  for (let i = 0; i < steps; i++) {
    transformed = transformed.map(([x, y]) => [-y, x]);
  }

  let minX = Infinity;
  let minY = Infinity;
  for (const [x, y] of transformed) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
  }

  return transformed.map(([x, y]) => [x - minX, y - minY]);
}

/**
 * Computes normalized bounding width & height of a cell list.
 */
export function getPatternBounds(
  cells: ReadonlyArray<readonly [number, number]>,
): { width: number; height: number } {
  if (cells.length === 0) return { width: 0, height: 0 };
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
  return { width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Encodes the live cells of a grid buffer into standard Conway Life RLE format,
 * tightly trimmed to the active bounding box.
 */
export function encodeRLE(
  grid: Uint8Array,
  cols: number,
  rows: number,
  meta?: { name?: string; comment?: string; rule?: string },
): string {
  let minX = cols;
  let maxX = -1;
  let minY = rows;
  let maxY = -1;

  for (let r = 0; r < rows; r++) {
    const offset = r * cols;
    for (let c = 0; c < cols; c++) {
      if (grid[offset + c] !== 0) {
        if (c < minX) minX = c;
        if (c > maxX) maxX = c;
        if (r < minY) minY = r;
        if (r > maxY) maxY = r;
      }
    }
  }

  const lines: string[] = [];
  if (meta?.name) {
    lines.push(`#N ${meta.name}`);
  }
  if (meta?.comment) {
    lines.push(`#C ${meta.comment}`);
  }

  const rule = meta?.rule ?? 'B3/S23';

  if (maxX < minX || maxY < minY) {
    lines.push(`x = 0, y = 0, rule = ${rule}`);
    lines.push('!');
    return lines.join('\n');
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  lines.push(`x = ${width}, y = ${height}, rule = ${rule}`);

  let raw = '';
  let pendingEmptyRows = 0;

  for (let r = minY; r <= maxY; r++) {
    const offset = r * cols;
    let lastLive = -1;
    for (let c = maxX; c >= minX; c--) {
      if (grid[offset + c] !== 0) {
        lastLive = c;
        break;
      }
    }

    if (lastLive === -1) {
      pendingEmptyRows++;
      continue;
    }

    if (pendingEmptyRows > 0) {
      raw += pendingEmptyRows > 1 ? `${pendingEmptyRows}$` : '$';
      pendingEmptyRows = 0;
    }

    let runVal = grid[offset + minX] ? 1 : 0;
    let runLen = 1;

    for (let c = minX + 1; c <= lastLive; c++) {
      const val = grid[offset + c] ? 1 : 0;
      if (val === runVal) {
        runLen++;
      } else {
        const tag = runVal === 1 ? 'o' : 'b';
        raw += runLen > 1 ? `${runLen}${tag}` : tag;
        runVal = val;
        runLen = 1;
      }
    }

    const lastTag = runVal === 1 ? 'o' : 'b';
    raw += runLen > 1 ? `${runLen}${lastTag}` : lastTag;

    if (r < maxY) {
      pendingEmptyRows = 1;
    }
  }

  raw += '!';

  // Wrap body at 70 characters per RLE convention
  for (let i = 0; i < raw.length; i += 70) {
    lines.push(raw.slice(i, i + 70));
  }

  return lines.join('\n');
}

/**
 * Decodes a standard Conway Life RLE string into normalized [col, row] coordinates.
 * Throws a descriptive Error if the input is malformed or empty.
 */
export function decodeRLE(input: string): DecodedRLE {
  const text = input.trim();
  if (!text) {
    throw new Error('RLE input is empty.');
  }

  const rawLines = text.split(/\r?\n/);
  let name: string | undefined;
  const comments: string[] = [];
  let headerWidth: number | null = null;
  let headerHeight: number | null = null;
  let rule = 'B3/S23';
  const bodyChunks: string[] = [];

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#')) {
      const tag = line.charAt(1).toUpperCase();
      const content = line.slice(2).trim();
      if (tag === 'N' && !name) {
        name = content;
      } else if (content) {
        comments.push(content);
      }
      continue;
    }

    if (line.toLowerCase().startsWith('x') && line.includes('=')) {
      const matchX = /x\s*=\s*(\d+)/i.exec(line);
      const matchY = /y\s*=\s*(\d+)/i.exec(line);
      const matchRule = /rule\s*=\s*([^\s,]+)/i.exec(line);
      if (matchX) headerWidth = Number(matchX[1]);
      if (matchY) headerHeight = Number(matchY[1]);
      if (matchRule) rule = matchRule[1];
      continue;
    }

    bodyChunks.push(line);
  }

  const body = bodyChunks.join('');
  if (!body && headerWidth === null) {
    throw new Error('No RLE pattern header or data found.');
  }

  const cells: Array<[number, number]> = [];
  let col = 0;
  let row = 0;
  let countStr = '';
  let maxCol = -1;
  let maxRow = -1;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch >= '0' && ch <= '9') {
      countStr += ch;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      continue;
    }

    const count = countStr ? Number(countStr) : 1;
    countStr = '';

    if (ch === 'b' || ch === 'B' || ch === '.') {
      col += count;
    } else if (ch === 'o' || ch === 'O' || ch === '*') {
      for (let k = 0; k < count; k++) {
        const x = col + k;
        cells.push([x, row]);
        if (x > maxCol) maxCol = x;
        if (row > maxRow) maxRow = row;
      }
      col += count;
    } else if (ch === '$') {
      row += count;
      col = 0;
    } else if (ch === '!') {
      break;
    } else {
      throw new Error(`Unexpected RLE token "${ch}" at position ${i + 1}.`);
    }
  }

  const computedW = maxCol >= 0 ? maxCol + 1 : 0;
  const computedH = maxRow >= 0 ? maxRow + 1 : 0;

  return {
    name,
    comments,
    width: Math.max(headerWidth ?? 0, computedW),
    height: Math.max(headerHeight ?? 0, computedH),
    rule,
    cells,
  };
}
