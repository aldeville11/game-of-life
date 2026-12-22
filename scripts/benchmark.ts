import {
  createGridBuffer,
  randomizeGrid,
  stepGeneration,
} from '../src/engine/simulation.ts';
import type { BoundaryMode } from '../src/types/life.ts';

interface BenchCase {
  cols: number;
  rows: number;
  boundaryMode: BoundaryMode;
  trackVisualBuffers: boolean;
  iterations: number;
}

interface BenchResult {
  label: string;
  cells: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  theoreticalFps: number;
  budgetPct60Fps: number;
}

const CASES: ReadonlyArray<BenchCase> = [
  { cols: 50, rows: 50, boundaryMode: 'wrap', trackVisualBuffers: true, iterations: 1000 },
  { cols: 50, rows: 50, boundaryMode: 'bounded', trackVisualBuffers: true, iterations: 1000 },
  { cols: 75, rows: 75, boundaryMode: 'wrap', trackVisualBuffers: true, iterations: 800 },
  { cols: 100, rows: 100, boundaryMode: 'wrap', trackVisualBuffers: true, iterations: 600 },
  { cols: 100, rows: 100, boundaryMode: 'bounded', trackVisualBuffers: true, iterations: 600 },
  { cols: 100, rows: 100, boundaryMode: 'wrap', trackVisualBuffers: false, iterations: 600 },
  { cols: 150, rows: 150, boundaryMode: 'wrap', trackVisualBuffers: true, iterations: 400 },
  { cols: 150, rows: 150, boundaryMode: 'bounded', trackVisualBuffers: true, iterations: 400 },
  { cols: 150, rows: 150, boundaryMode: 'wrap', trackVisualBuffers: false, iterations: 400 },
];

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function runBench(config: BenchCase): BenchResult {
  const { cols, rows, boundaryMode, trackVisualBuffers, iterations } = config;
  let current = createGridBuffer(cols, rows);
  let next = createGridBuffer(cols, rows);
  const age = trackVisualBuffers ? createGridBuffer(cols, rows) : undefined;
  const trails = trackVisualBuffers ? createGridBuffer(cols, rows) : undefined;

  randomizeGrid(current, 0.3, age, trails, seededRandom(42));

  // Warmup for V8 JIT
  for (let i = 0; i < 60; i++) {
    stepGeneration(current, next, cols, rows, boundaryMode, age, trails);
    const tmp = current;
    current = next;
    next = tmp;
  }

  const samples = new Float64Array(iterations);
  let totalMs = 0;

  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    stepGeneration(current, next, cols, rows, boundaryMode, age, trails);
    const dt = performance.now() - t0;
    samples[i] = dt;
    totalMs += dt;
    const tmp = current;
    current = next;
    next = tmp;
  }

  samples.sort();
  const avgMs = totalMs / iterations;
  const p95Ms = samples[Math.floor(iterations * 0.95)];
  const maxMs = samples[iterations - 1];
  const theoreticalFps = avgMs > 0 ? Math.min(9999, 1000 / avgMs) : 9999;
  const budgetPct60Fps = (avgMs / 16.667) * 100;

  return {
    label: `${cols}×${rows} ${boundaryMode.padEnd(7)} ${trackVisualBuffers ? 'age+trails' : 'raw-grid  '}`,
    cells: cols * rows,
    avgMs,
    p95Ms,
    maxMs,
    theoreticalFps,
    budgetPct60Fps,
  };
}

console.log("Conway's Game of Life — Engine Step Benchmark (30% dense, deterministic seed)");
console.log('='.repeat(94));
console.log(
  'Configuration                  | Cells  | Avg ms | P95 ms | Max ms | Est. FPS | % of 16.7ms',
);
console.log('-'.repeat(94));

for (const cfg of CASES) {
  const r = runBench(cfg);
  console.log(
    `${r.label} | ${String(r.cells).padStart(6)} | ${r.avgMs.toFixed(3).padStart(6)} | ${r.p95Ms.toFixed(3).padStart(6)} | ${r.maxMs.toFixed(3).padStart(6)} | ${Math.round(r.theoreticalFps).toLocaleString('en-US').padStart(8)} | ${r.budgetPct60Fps.toFixed(2).padStart(9)}%`,
  );
}
console.log('='.repeat(94));
