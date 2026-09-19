# Shopkeeper

A business-and-economics game for children. You inherit an empty general store
in a small California town in 1883 and have one month to prove to the relative
who gave it to you that you can run it.

See [`docs/design.md`](docs/design.md) for the design, and
[`docs/price-research.md`](docs/price-research.md) for where every historical
price comes from.

## Running it

```bash
npm install
npm run dev
```

The conversation layer needs a Gemini key. Copy `.env.example` to `.env` and
fill it in:

```bash
cp .env.example .env
```

**The key is read only by the Node process that serves `/api/*` and must never
reach the browser bundle.** `npm test` builds the real bundle with a canary key
in the environment and fails if any trace of it, or even the name of the
variable, appears in the output.

Without a key the game still plays: prices typed at the counter are understood
deterministically and the customers fall back to scripted lines.

## Scripts

| | |
|---|---|
| `npm run dev` | Vite dev server with the API mounted |
| `npm test` | Unit, integration, calibration and secret-leak tests |
| `npm run calibrate` | The full difficulty sweep (`SEEDS=200 npm run calibrate` for a deeper one) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Portable static bundle in `dist/` |

## Layout

```
src/sim/       the simulation. Pure TypeScript, no React, no rendering.
               Event-sourced: seed + ordered log + day snapshots, so the
               game can be rewound to any past day without re-rolling a
               die or re-calling a model.
src/content/   the curated 1880s item pool, name pools, letter and
               scripted dialogue.
src/ai/        the conversation layer. Deterministic fast path first,
               model second, engine validation always.
src/ui/        React shell.
server/        the API proxy. The only place the key exists.
harness/       scripted players and the calibration sweep.
```

The simulation core must stay framework-free: the calibration harness drives it
headlessly thousands of times, and that is the only way to know whether Easy is
actually easy.
