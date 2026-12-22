---
description: Project-specific invariants for the Game of Life Canvas engine, CI, and Cloud Run packaging.
---

# Game of Life — Engineering Invariants

## HTML5 Canvas & ResizeObserver
- Keep `<canvas>` positioned `absolute inset-0 h-full w-full` inside a dedicated padding-free measured wrapper; measure `clientWidth` / `clientHeight` and never mutate `canvas.style.width` / `canvas.style.height` inside `ResizeObserver` (avoids vertical runaway growth on stacked mobile/tablet layouts).
- Only guard `canvas.width` / `canvas.height` reallocation when backing pixel size is unchanged; always run `recomputeViewport(cols, rows)` and redraw when grid dimensions change.

## Engine Performance
- Keep `stepGeneration` allocation-free using double-buffered `Uint8Array` grids and precomputed 9-element `birth`/`survive` lookup masks (`src/engine/rules.ts`).
- Do not push Undo/Redo snapshots during continuous playback ticks (only on discrete user actions and Play start).

## CI & Deployment
- In `.github/workflows/deploy-pages.yml`, keep Pages artifact upload and `deploy` gated behind `workflow_dispatch` or `vars.ENABLE_GITHUB_PAGES == 'true'` so push/PR CI stays green when hosting on Cloud Run (`https://conway-life.cloud.run`).
- `npm prune --omit=dev` is run before Cloud Run `--no-build` deploys; run `npm install` before local tests, linting, or Vite builds if `devDependencies` were pruned.
- Verification commands: `npm test`, `npm run lint`, `npm run build`, and `npm run bench`.
