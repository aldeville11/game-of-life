# Conway's Game of Life (v2)

A high-performance, dark-mode retro-futuristic **Conway's Game of Life** web application built with **React**, **TypeScript**, **Tailwind CSS v4**, **HTML5 Canvas**, and **Vite**.

## Features

- **Interactive HTML5 Canvas Grid**
  - Configurable grid size (`50×50`, `75×75`, `100×100` presets, or custom `20`–`150` rows/columns).
  - **Draw Mode (`D`)**: Desktop click & continuous drag-to-draw (with Bresenham line interpolation so fast drags never skip cells), plus mobile touch tap & drag support (`touch-action: none`).
  - **Stamp Mode (`P`)**: Select any classic preset, hover for a live translucent **ghost preview**, rotate 90° clockwise (`T`), and click to stamp directly onto the existing grid without clearing.
  - **Zoom & Pan**: Cursor-anchored mouse-wheel zoom (`50%–600%`), `-` / `100%` / `+` / `Fit` buttons, and Pan tool (or hold `Shift + drag` / middle-click drag).
  - Crisp HiDPI (`devicePixelRatio`) rendering with an offscreen cached grid layer and viewport cell culling.
- **RLE Import / Export**
  - Standard Conway Life Run-Length Encoded (`.rle`) format with `#N`/`#C` metadata comments and `B3/S23` headers.
  - Copy to clipboard, download `.rle`, paste RLE text, or load a `.rle` file from disk (auto-expanding the grid if needed).
- **Phosphor Color Themes**
  - Instant switching between **Phosphor Mint**, **Amber CRT**, and **Radar Ice** themes (updates canvas cells, age buckets, phosphor trails, sliders, and UI accents).
- **Zero-Bottleneck Simulation Engine**
  - Double-buffered `Uint8Array` grids stored in mutable React refs.
  - `requestAnimationFrame` fixed-timestep loop with throttled React telemetry updates to maintain 60 FPS on `50×50` to `100×100` grids.
  - Toggleable boundary mode: **Wrap Edges** (toroidal) or **Solid Walls** (bounded).
- **Simulation Controls & Telemetry**
  - Play / Pause (`Space`), Step +1 generation (`→` or `S`), Seed (`R`), and Clear (`C`).
  - Speed control slider (`1–60 FPS` with tick interval in `ms`) and seed density slider (`10%–70%`).
  - Live telemetry dashboard: Generation count, Population & density %, actual FPS vs target speed, and per-tick compute time (`ms`).
- **Classic Preset Patterns**
  - **Glider** (P4 diagonal spaceship), **LWSS** (P4 horizontal spaceship), **Gosper Glider Gun** (P30 emitter), and **Pulsar** (P3 oscillator).

## Project Structure

```text
src/
  types/life.ts            # Strict types, theme palettes, camera & tool types
  engine/
    simulation.ts          # Pure Uint8Array B3/S23 engine & buffer utilities
    patterns.ts            # Classic pattern coordinate definitions
    rle.ts                 # RLE encode/decode codec & 90° rotation helper
    simulation.test.ts     # Vitest unit tests for Conway rules & patterns
    rle.test.ts            # Vitest unit tests for RLE round-trips & rotation
  canvas/renderer.ts       # Cached Canvas 2D renderer, culling, themes & ghost preview
  hooks/useGameOfLife.ts   # Ref-backed double-buffer loop, stamp & RLE handlers
  components/
    StatsDashboard.tsx     # Generation, population, FPS, and tick ms bar
    LifeCanvas.tsx         # Draw/Stamp/Pan tools, wheel zoom & pointer drawing
    ControlPanel.tsx       # Transport, RLE trigger, sliders, themes & display toggles
    PatternPresets.tsx     # 2x2 preset cards with SVG previews & Replace/Stamp toggle
    RLEModal.tsx           # Import/export RLE modal dialog
  App.tsx                  # Layout shell, theme CSS vars & global shortcuts
  index.css                # Tailwind v4 tokens & themed range sliders
```

## Local Setup

```bash
cd game-of-life
npm install
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm test` | Run Vitest unit tests for Conway rules, presets, RLE & rotation |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run bench` | Run Node.js CPU tick benchmark (`50×50` to `150×150`) |
| `npm run lint` | Run Oxlint checks |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

## Deployment

This repository includes ready-to-use static hosting configs:

- **Vercel** (`vercel.json`) — Import the repo in Vercel and deploy (zero extra config).
- **Netlify** (`netlify.toml`) — Connect the repo in Netlify (Node 22, publishes `dist/`).
- **GitHub Pages** (`.github/workflows/deploy-pages.yml`) — Enable *Settings → Pages → Source: GitHub Actions* and push to `main`. Relative asset paths (`base: './'`) work on both root domains and project subpaths.
