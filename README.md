# Last Node: 32x32

Mobile-first browser prototype: hold a collapsing planetary relay by routing enemies, spending scarce energy, and building a run-defining upgrade engine.

## Play

- **GitHub Pages (permanent):** enable once, then open  
  [https://okanrende.github.io/last-node/](https://okanrende.github.io/last-node/)  
  Repo → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch `gh-pages` / root (`/`) → Save**
- Redeploy Pages after future builds: `GH_TOKEN=… bash scripts/deploy-gh-pages.sh`

## Stack

- Phaser **3.80.1**
- TypeScript **5.7**
- Vite **5.4**
- Vitest + `@vitest/coverage-v8`
- Playwright (dev/test) for real-browser E2E
- ESLint + Prettier

No runtime dependency beyond Phaser. Offline, single-player, local save only.

## Setup

```bash
npm install
npx playwright install chromium   # once, for E2E
npm run dev
```

Open the Vite URL (default `http://localhost:5173`). Portrait **360×640** is the design target.

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Serve `dist/` on `:4173` |
| `npm run test` | Vitest unit/integration |
| `npm run test:watch` | Vitest watch |
| `npm run test:e2e` | Build + Playwright against production preview |
| `npm run test:e2e:headed` | Same, headed browser |
| `npm run smoke:real` | Headless real-loop victory smoke (`SMOKE_SEED` optional) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## Controls

### Mobile (portrait)

- Bottom toolbar selects one of eight tile types
- Tap a grid cell to place the selected tile
- Long-press to remove a placed tile (no refund)
- Tap a placed beacon to activate it (2 energy)
- Magnified cursor preview near finger + placement highlight

### Desktop

- Click places selected tile
- Right-click removes
- Keys `1`–`8` select tile type
- `Space` pauses
- `Escape` opens pause/settings

## Architecture

```
src/
  scenes/     Boot, Menu, ZoneSelect, Game, CardPick, Pause, GameOver, Victory
  core/       EventBus, StateMachine, SaveSystem, Rng, Grid
  systems/    Energy, Pathfinding, Placement, Card, Upgrade, Telemetry, GameRun
  entities/   Node, Enemy, Projectile
  bosses/     TheStatic, TheCascade
  data/       cards, enemies, waves, tiles, bosses, zones, tuning
  e2e/        AutoPilot, Harness (window.__LN__), realRun simulator
  ui/         HUD helpers, procedural technician
  audio/      runtime Web Audio tones
  debug/      smoke wrapper
```

Balance lives in `src/data/*` and is marked `TUNING_HYPOTHESIS` in `src/data/tuning.ts`.

## E2E / harness

Production builds expose `window.__LN__` when loaded (always installed; safe no-op for players).

Useful query params:

```
/?e2e=1&autostart=1&seed=3237998081&speed=48&zone=quiet-grid
```

Playwright (`e2e/full-run.spec.ts`) serves the **production** build via `vite preview` and:

1. Plays a genuine seeded run with AutoPilot (real `GameRun.update`, **no** `debugAdvanceWave`)
2. Covers desktop + mobile portrait control paths
3. Verifies pause freeze, boss telegraphs/phases/shape cues, and once-per-wave cards

```bash
npm run test:e2e
```

## Zones & persistence

1. **Quiet Grid** — unlocked by default  
2. **Frayed Edge** — spawn intervals 20% shorter (after Quiet Grid win)  
3. **Black Node** — max energy 5 (after Frayed Edge win)

- Save key: `last-node-32x32/save/v1`
- Telemetry key: `last-node-32x32/telemetry/v1`

## Debug (non-production)

Enable **Debug HUD** in Settings (dev builds).

- `F1` advance wave · `F2` spawn Static · `F3` +3 energy · `F4` refill HP
- Pause menu: copy telemetry JSON
- Seed + RNG state shown when Debug HUD is on

## Bundle

Production build code-splits Phaser into its own async chunk and lazy-loads scenes:

| Asset | ~raw | ~gzip |
|---|---:|---:|
| `index-*.js` (app) | ~64 kB | ~20 kB |
| `phaser-*.js` | ~1464 kB | ~335 kB |
| Scene chunks | ~0.5–13 kB each | — |

Phaser dominates size; further reduction would require replacing the engine.

## Known tuning risks

- Wave 7 energy pressure is intentional but unvalidated.
- Card stack curve `1.0 / 1.6 / 1.95` may over-reward early Damage.
- Beacon soak vs The Static is mandatory counterplay — energy starvation loses the pulse war.
- `nodeBaseRange` / damage were raised so the fixed node can contest the Static arena (8 tiles north) and Cascade without soft-locking on adds.
- Autopilot is a test aid, not a skill ceiling.

## Final verification (this workspace)

| Check | Result |
|---|---|
| `npm run test` | 50 passed |
| `npm run lint` | clean |
| `npm run build` | success (code-split) |
| `npx playwright test` | 6 passed |
| Real-browser smoke seed | **`0xC0FFEE01`** (3237998081) → victory |

## Git remote

This cloud environment was launched **without** a GitHub repository or `gh` credentials. Commits are local until a remote is attached:

```bash
git remote add origin git@github.com:<you>/<repo>.git
git checkout -b main
git push -u origin main
```
