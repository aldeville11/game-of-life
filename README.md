# Conway's Game of Life (v5)

A high-performance, dark-mode retro-futuristic **Conway's Game of Life & Cellular Automaton Studio** built with **React**, **TypeScript**, **Tailwind CSS v4**, **HTML5 Canvas**, and **Vite**.

## Features

- **Live Population History Sparkline**
  - Compact inline SVG trendline inside the **Population** telemetry card tracking the last `60` generations (min/peak tooltip, themed stroke & gradient fill) with zero extra hot-loop allocations.
- **Shareable Pattern URL Links**
  - One-click **Share** button encodes the live board (RLE body), grid size, rule notation (including custom rules), boundary mode, color theme, and speed into a URL-safe `#s=...` hash fragment and copies it to the clipboard. Opening the link hydrates the exact state automatically.
- **Custom & Alternate Cellular Automaton Rules (B/S Notation)**
  - Fast `Uint8Array` lookup-table engine supporting **Conway (`B3/S23`)**, **HighLife (`B36/S23`)**, **Day & Night (`B3678/S34678`)**, **Seeds (`B2/S`)**, **Maze (`B3/S12345`)**, and **Custom B/S…** (accepts `B368/S245` or `245/368` with live validation).
  - RLE import/export preserves built-in and custom rule notations automatically.
- **Undo / Redo History**
  - Up to `40` lightweight grid snapshots (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`) across draw strokes, stamps, steps, clear, seed, presets, RLE imports, grid resizes, and Play runs.
- **PNG Snapshot Export**
  - One-click **PNG** camera button in the canvas toolbar downloads the current viewport render as `game-of-life-<cols>x<rows>-gen-<N>.png`.
- **Interactive HTML5 Canvas Grid**
  - Configurable grid size (`50×50`, `75×75`, `100×100` presets, or custom `20`–`150` rows/columns).
  - **Draw Mode (`D`)**: Desktop click & continuous drag-to-draw (with Bresenham line interpolation so fast drags never skip cells), plus mobile touch tap & drag support (`touch-action: none`).
  - **Stamp Mode (`P`)**: Select any classic preset, hover for a live translucent **ghost preview**, rotate 90° clockwise (`T`), and click to stamp directly onto the existing grid without clearing.
  - **Zoom & Pan**: Cursor-anchored mouse-wheel zoom (`50%–600%`), `-` / `100%` / `+` / `Fit` buttons, and Pan tool (or hold `Shift + drag` / middle-click drag).
  - Crisp HiDPI (`devicePixelRatio`) rendering with an offscreen cached grid layer and viewport cell culling.
- **RLE Import / Export**
  - Standard Conway Life Run-Length Encoded (`.rle`) format with `#N`/`#C` metadata comments and `B/S` rule headers.
  - Copy to clipboard, download `.rle`, paste RLE text, or load a `.rle` file from disk (auto-expanding the grid if needed).
- **Phosphor Color Themes**
  - Instant switching between **Phosphor Mint**, **Amber CRT**, and **Radar Ice** themes (updates canvas cells, age buckets, phosphor trails, sliders, and UI accents).
- **Zero-Bottleneck Simulation Engine**
  - Double-buffered `Uint8Array` grids stored in mutable React refs.
  - `requestAnimationFrame` fixed-timestep loop with throttled React telemetry updates to maintain 60 FPS on `50×50` to `150×150` grids.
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
    simulation.ts          # Pure Uint8Array cellular automaton engine
    rules.ts               # B/S rule notation parser & custom Uint8Array lookup masks
    patterns.ts            # Classic pattern coordinate definitions
    rle.ts                 # RLE encode/decode codec & 90° rotation helper
    shareUrl.ts            # URL-hash `#s=...` share link codec
    simulation.test.ts     # Vitest unit tests for Conway rules & patterns
    rules.test.ts          # Vitest unit tests for built-in/custom rules & parser
    rle.test.ts            # Vitest unit tests for RLE round-trips & rotation
    shareUrl.test.ts       # Vitest unit tests for share URL encoding/hydration
  canvas/renderer.ts       # Cached Canvas 2D renderer, culling, themes & ghost preview
  hooks/useGameOfLife.ts   # Double-buffer loop, Undo/Redo, rules, RLE & share URLs
  components/
    StatsDashboard.tsx     # Generation, population, FPS, and tick ms bar
    LifeCanvas.tsx         # Draw/Stamp/Pan tools, wheel zoom, PNG & Share buttons
    ControlPanel.tsx       # Transport, Undo/Redo, RLE, Rule selector/input & themes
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
- **GitHub Pages** (`.github/workflows/deploy-pages.yml`) — CI (test, lint, build) runs on every push and PR. To also auto-deploy to GitHub Pages, enable *Settings → Pages → Source: GitHub Actions* and set the repo variable `ENABLE_GITHUB_PAGES=true` (or trigger the workflow manually via `workflow_dispatch`). Relative asset paths (`base: './'`) work on both root domains and project subpaths.
