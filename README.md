# Shopkeeper

A business-and-economics game for children. You inherit an empty general store
in a small California town in 1883 and have one month to prove to the relative
who gave it to you that you can run it.

| Document | What it is |
|---|---|
| [`docs/design.md`](docs/design.md) | The design: what the game is, what it teaches, every decision and why |
| [`docs/methodology.md`](docs/methodology.md) | **How to price a period and build a tech tree from it** — the method, the traps, and the checklist for porting to a new setting |
| [`docs/price-research.md`](docs/price-research.md) | The working: every figure, its source, and the null results |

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

## Deploying

`npm run build` produces a portable static bundle, and `server/index.ts` is a
framework-free Node process that serves it alongside the API proxy. It reads
`PORT` from the environment, so Cloud Run, Fly, Render or a plain VM all work
without changes. There is a `Dockerfile`; the key is supplied at run time and
never baked into the image.

```bash
npm run serve            # the production server locally
npm run deploy:cloudrun  # needs the key in Secret Manager as `gemini-key`
```

### The playtest deployment

Running at **https://shopkeeper-930198607900.us-west1.run.app**, behind a
shared-password gate. Everything is covered, static files included.

```bash
gcloud secrets versions access latest --secret playtest-password --project shopkeeper-game
```

The username is `player`. Both the password and the Gemini key live in Secret
Manager and are injected at run time; neither is in the image or the repo.

**This is not a public launch and the gate is not a substitute for one.** The
design treats content curation as the real blocker: 1880s California runs
straight into the Chinese Exclusion Act and a good deal else, and Easy mode's
curated name, customer and headline sets are not finished. A password keeps a
half-built children's game off the open web while it is being tried out; it
does not make the content ready. Identity-Aware Proxy is the upgrade path if
real accounts are ever wanted.

## Scripts

| | |
|---|---|
| `npm run dev` | Vite dev server with the API mounted |
| `npm test` | Unit, integration, calibration and secret-leak tests |
| `npm run calibrate` | The full difficulty sweep (`SEEDS=200 npm run calibrate` for a deeper one) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Portable static bundle in `dist/` |
| `npm run serve` | The production server (static + API) on `PORT` |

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
