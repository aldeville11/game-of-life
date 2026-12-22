export type BoundaryMode = 'wrap' | 'bounded';

export type PatternId = 'glider' | 'lwss' | 'gosper-gun' | 'pulsar';

export type ToolMode = 'draw' | 'stamp' | 'pan';

export type RotationQuarter = 0 | 1 | 2 | 3;

export type ThemeId = 'mint' | 'amber' | 'ice';

export interface ThemePalette {
  id: ThemeId;
  label: string;
  swatch: string;
  cellUniform: string;
  ageBuckets: readonly [string, string, string, string, string];
  trailStyles: readonly [string, string, string, string];
  wrapBorder: string;
  ghostFill: string;
  ghostStroke: string;
  hoverEmptyFill: string;
  hoverEmptyStroke: string;
}

export const THEMES: Readonly<Record<ThemeId, ThemePalette>> = {
  mint: {
    id: 'mint',
    label: 'Phosphor Mint',
    swatch: '#38f2b8',
    cellUniform: '#38f2b8',
    ageBuckets: ['#d8fff3', '#4ff7c2', '#22d9b8', '#199cb5', '#1c6f96'],
    trailStyles: [
      'rgba(34, 217, 184, 0.05)',
      'rgba(34, 217, 184, 0.10)',
      'rgba(34, 217, 184, 0.16)',
      'rgba(56, 242, 184, 0.23)',
    ],
    wrapBorder: 'rgba(56, 242, 184, 0.30)',
    ghostFill: 'rgba(56, 242, 184, 0.34)',
    ghostStroke: 'rgba(216, 255, 243, 0.85)',
    hoverEmptyFill: 'rgba(56, 242, 184, 0.20)',
    hoverEmptyStroke: 'rgba(56, 242, 184, 0.85)',
  },
  amber: {
    id: 'amber',
    label: 'Amber CRT',
    swatch: '#f5b942',
    cellUniform: '#f5b942',
    ageBuckets: ['#fff2cc', '#ffd166', '#f5a623', '#d97706', '#9a4f0a'],
    trailStyles: [
      'rgba(245, 185, 66, 0.05)',
      'rgba(245, 185, 66, 0.10)',
      'rgba(245, 185, 66, 0.16)',
      'rgba(255, 209, 102, 0.23)',
    ],
    wrapBorder: 'rgba(245, 185, 66, 0.34)',
    ghostFill: 'rgba(245, 185, 66, 0.34)',
    ghostStroke: 'rgba(255, 242, 204, 0.85)',
    hoverEmptyFill: 'rgba(245, 185, 66, 0.20)',
    hoverEmptyStroke: 'rgba(245, 185, 66, 0.85)',
  },
  ice: {
    id: 'ice',
    label: 'Radar Ice',
    swatch: '#38bdf8',
    cellUniform: '#38bdf8',
    ageBuckets: ['#e0f6ff', '#67e8f9', '#38bdf8', '#0284c7', '#1d4ed8'],
    trailStyles: [
      'rgba(56, 189, 248, 0.05)',
      'rgba(56, 189, 248, 0.10)',
      'rgba(56, 189, 248, 0.16)',
      'rgba(103, 232, 249, 0.23)',
    ],
    wrapBorder: 'rgba(56, 189, 248, 0.32)',
    ghostFill: 'rgba(56, 189, 248, 0.34)',
    ghostStroke: 'rgba(224, 246, 255, 0.85)',
    hoverEmptyFill: 'rgba(56, 189, 248, 0.20)',
    hoverEmptyStroke: 'rgba(56, 189, 248, 0.85)',
  },
};

export const THEME_LIST: ReadonlyArray<ThemePalette> = [
  THEMES.mint,
  THEMES.amber,
  THEMES.ice,
];

export interface CameraState {
  zoom: number;
  panX: number;
  panY: number;
}

export interface GridDimensions {
  cols: number;
  rows: number;
}

export interface CellCoord {
  col: number;
  row: number;
}

export interface PatternDefinition {
  id: PatternId;
  name: string;
  shortName: string;
  category: string;
  period: string;
  description: string;
  width: number;
  height: number;
  minCols: number;
  minRows: number;
  cells: ReadonlyArray<readonly [number, number]>;
}

export interface SimulationStats {
  generation: number;
  population: number;
  actualFps: number;
  tickMs: number;
  density: number;
  populationHistory: ReadonlyArray<number>;
}

export interface GhostPreview {
  cells: ReadonlyArray<readonly [number, number]>;
  anchorCol: number;
  anchorRow: number;
}

export interface RenderOptions {
  showGrid: boolean;
  showTrails: boolean;
  colorByAge: boolean;
  boundaryMode: BoundaryMode;
  themeId: ThemeId;
  hoverCell: CellCoord | null;
  ghostPreview: GhostPreview | null;
}

export interface GridPresetOption {
  label: string;
  cols: number;
  rows: number;
}

export const GRID_PRESETS: ReadonlyArray<GridPresetOption> = [
  { label: '50×50', cols: 50, rows: 50 },
  { label: '75×75', cols: 75, rows: 75 },
  { label: '100×100', cols: 100, rows: 100 },
];

export const MIN_GRID_SIZE = 20;
export const MAX_GRID_SIZE = 150;
export const MIN_SPEED_FPS = 1;
export const MAX_SPEED_FPS = 60;
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 6;
export const DEFAULT_GRID_SIZE: GridDimensions = { cols: 75, rows: 75 };
export const DEFAULT_SPEED_FPS = 18;
export const DEFAULT_RANDOM_DENSITY = 0.28;
