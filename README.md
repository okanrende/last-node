# Last Node: 32x32

Mobile-first browser prototype: hold a collapsing planetary relay by routing enemies, spending scarce energy, and building a run-defining upgrade engine.

## Stack

- Phaser 3.80+
- TypeScript 5
- Vite 5
- Vitest (+ `@vitest/coverage-v8`)
- ESLint + Prettier

No runtime dependency beyond Phaser. Offline, single-player, local save only.

## Setup

```bash
npm install
npm run dev
```

Scripts:

| Command              | Purpose                      |
| -------------------- | ---------------------------- |
| `npm run dev`        | Local dev server             |
| `npm run build`      | Typecheck + production build |
| `npm run preview`    | Preview production build     |
| `npm run test`       | Vitest once                  |
| `npm run test:watch` | Vitest watch                 |
| `npm run lint`       | ESLint                       |
| `npm run format`     | Prettier                     |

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
  ui/         procedural technician drawer
  audio/      runtime Web Audio tones
  debug/      headless smoke runner
```

Balance lives in `src/data/*` and is marked `TUNING_HYPOTHESIS` in `src/data/tuning.ts`. Keep values out of entity logic.

## Zones

1. **Quiet Grid** — unlocked by default
2. **Frayed Edge** — spawn intervals 20% shorter (unlock after Quiet Grid win)
3. **Black Node** — max energy 5 (unlock after Frayed Edge win)

Save key: `last-node-32x32/save/v1`  
Telemetry key: `last-node-32x32/telemetry/v1`

## Debug controls (non-production)

Enable **Debug HUD** in Settings (dev builds).

- `F1` — advance / clear current wave
- `F2` — spawn The Static
- `F3` — grant 3 energy
- `F4` — refill node HP
- Pause menu: copy telemetry JSON
- Seed + RNG state shown when Debug HUD is on

## Known tuning risks

- Wave 7 energy pressure is intentional but unvalidated — telemetry logs gained/spent/end-of-wave energy.
- Card stack curve `1.0 / 1.6 / 1.95` may over-reward early Damage picks.
- Beacon absorb vs The Static may feel mandatory; watch pulse soak rates.
- Frayed Edge +20% spawn rate may spike difficulty before Economy cards come online.
- Phase Shift is high-risk by design; monitor wipe rate after pick.

## Visual direction

Procedural Phaser primitives only — no external art. Palette: navy `#0a1428`, teal `#3df0d8`, amber `#f0a83d`, brass `#c19a4b`. Technician silhouette matches the design brief (hooded cloak, tool belt, crystal staff) as original placeholder art.
