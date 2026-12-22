import type { BoundaryMode, ThemeId } from '../types/life.ts';
import {
  MAX_GRID_SIZE,
  MAX_SPEED_FPS,
  MIN_GRID_SIZE,
  MIN_SPEED_FPS,
  THEMES,
} from '../types/life.ts';
import { decodeRLE, encodeRLE } from './rle.ts';
import { parseRuleNotation } from './rules.ts';

export const SHARE_HASH_PREFIX = '#s=';

export interface ShareableState {
  cols: number;
  rows: number;
  ruleNotation: string;
  boundaryMode: BoundaryMode;
  themeId: ThemeId;
  speedFps: number;
  rle: string;
}

export interface DecodedShareState {
  cols: number;
  rows: number;
  ruleNotation: string;
  boundaryMode: BoundaryMode;
  themeId: ThemeId;
  speedFps: number;
  cells: Array<[number, number]>;
  width: number;
  height: number;
}

interface WirePayload {
  v: 1;
  c: number;
  r: number;
  rl: string;
  w: 0 | 1;
  t: ThemeId;
  f: number;
  p: string;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}

/**
 * Compresses the live grid buffer, dimensions, rule notation, boundary mode,
 * color theme, and speed into a URL-safe `#s=...` hash fragment.
 */
export function encodeShareHash(
  grid: Uint8Array,
  state: Omit<ShareableState, 'rle'>,
): string {
  const fullRle = encodeRLE(grid, state.cols, state.rows, {
    rule: state.ruleNotation,
  });
  // Strip comment & header lines so only the compact RLE body travels in the URL
  const rleBody = fullRle
    .split('\n')
    .filter((line) => line && !line.startsWith('#') && !/^x\s*=/i.test(line))
    .join('');

  const { normalized } = parseRuleNotation(state.ruleNotation);

  const payload: WirePayload = {
    v: 1,
    c: clampInt(state.cols, MIN_GRID_SIZE, MAX_GRID_SIZE, 75),
    r: clampInt(state.rows, MIN_GRID_SIZE, MAX_GRID_SIZE, 75),
    rl: normalized,
    w: state.boundaryMode === 'wrap' ? 1 : 0,
    t: isThemeId(state.themeId) ? state.themeId : 'mint',
    f: clampInt(state.speedFps, MIN_SPEED_FPS, MAX_SPEED_FPS, 18),
    p: rleBody,
  };

  return `${SHARE_HASH_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

/**
 * Decodes a `#s=...` hash fragment back into a validated simulation state.
 * Returns null when the hash does not contain a share payload or is invalid.
 */
export function decodeShareHash(hash: string): DecodedShareState | null {
  if (!hash || !hash.startsWith(SHARE_HASH_PREFIX)) {
    return null;
  }

  const encoded = hash.slice(SHARE_HASH_PREFIX.length).trim();
  if (!encoded) {
    return null;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<WirePayload>;
    if (!parsed || parsed.v !== 1 || typeof parsed.p !== 'string') {
      return null;
    }

    const rule =
      typeof parsed.rl === 'string'
        ? parseRuleNotation(parsed.rl).normalized
        : 'B3/S23';

    const decoded = decodeRLE(`x = 0, y = 0, rule = ${rule}\n${parsed.p}`);

    return {
      cols: clampInt(Number(parsed.c), MIN_GRID_SIZE, MAX_GRID_SIZE, 75),
      rows: clampInt(Number(parsed.r), MIN_GRID_SIZE, MAX_GRID_SIZE, 75),
      ruleNotation: rule,
      boundaryMode: parsed.w === 0 ? 'bounded' : 'wrap',
      themeId: isThemeId(parsed.t) ? parsed.t : 'mint',
      speedFps: clampInt(Number(parsed.f), MIN_SPEED_FPS, MAX_SPEED_FPS, 18),
      cells: decoded.cells,
      width: decoded.width,
      height: decoded.height,
    };
  } catch {
    return null;
  }
}

/**
 * Builds a complete shareable URL preserving the current origin and pathname.
 */
export function buildShareUrl(
  grid: Uint8Array,
  state: Omit<ShareableState, 'rle'>,
  baseUrl?: string,
): { url: string; hash: string } {
  const hash = encodeShareHash(grid, state);
  if (baseUrl) {
    const url = new URL(baseUrl);
    url.hash = hash;
    return { url: url.toString(), hash };
  }
  const url = new URL(window.location.href);
  url.hash = hash;
  return { url: url.toString(), hash };
}
