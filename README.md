# Shopkeeper

A business-and-economics game for children. You inherit an empty general store
in a small California town in 1883 and have one month to prove to the relative
who gave it to you that you can run it.

![The shop floor: a customer at the counter, the day's trade in the feed, the sign board below](docs/screenshots/01-shop-floor.jpg)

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

That is the whole setup. **There is no API key and no account, and the game is
complete without one.** Four customers in five never speak anyway — most trade
in a general store is wordless, settled against the sign board — and at the
counter a price you type is understood deterministically, with the customers
answering from scripted period lines. The entire difficulty curve in
`harness/` is measured this way, with zero model calls, so "winnable without a
model" is a tested property rather than a hope.

### The conversation layer is optional

With a Gemini key, the customers at the counter are played by a model instead
of a script: they haggle, ask after your family, agree to collect something on
Thursday. It is the best part of the game and it is not the game.

```bash
cp .env.example .env   # then put a key in it
```

**The key is read only by the Node process that serves `/api/*` and must never
reach the browser bundle.** `npm test` builds the real bundle with a canary key
in the environment and fails if any trace of it, or even the name of the
variable, appears in the output.

Before you turn it on, read the next section. It is short and it matters.

## Before you host this for anyone else

Running it on your own machine for your own family is one thing. Putting it on
the internet with a key behind it is another, and there are three things worth
knowing first. None of them is a reason not to; all of them are easier to deal
with before than after.

**1. A model provider's terms may not permit this at all.** This is a game for
children, and that is not incidental — it is the first line of this README.
Google's Gemini API Additional Terms ("Age Requirements") and the Google Cloud
Service Specific Terms §20(d) both bar use of their generative AI in a service
"directed towards or is likely to be accessed by individuals under the age of
18". Read as written there is no exception, no approval route and no parental
consent path, and limiting access to people you know does not change what the
service is directed towards. Anthropic's Usage Policy, by contrast, permits
products serving minors subject to additional guidelines — safeguards, a
child-safety system prompt, a public COPPA statement, AI disclosure. Check your
provider's current terms yourself; they change, and this paragraph is a pointer,
not advice. **If you would rather not think about any of it, run the game with
no key.** It is designed to be whole that way.

**2. It costs money, and the ceiling is higher than the floor.** Measured
against the live API in October 2026: a counter exchange is about 975 tokens
and a diary entry about 405, which comes to roughly **$0.25 per player-month
and $0.70 for a complete three-month game**. That is nothing. The exposure is
not the typical player but the atypical one: the rate limiter in
`server/handler.ts` is a global counter in process memory, so it is per
instance, not per user, and an autoscaling host multiplies it. Saturated, that
is tens of dollars an hour. **Put a hard quota on the key and a budget alert on
the project before you expose it**, and consider a per-user limit rather than
the global one.

**3. Whatever a child types at the counter goes to the model provider.** Not to
this project — the server keeps nothing, logs no player input, and all game
state lives in the player's own browser — but the words themselves leave the
machine. On Google's free tier, input is marked as used to improve their
products; on the paid tier it is not. If you run this for children, use the
paid tier, and tell their parents what it does. The three webfonts in
`index.html` are also a request to Google on every page load; see
`LICENSE-CONTENT` for how to self-host them if you would rather not.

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

### The author's playtest deployment

There is a private instance on Cloud Run behind a shared-password gate, for
friends and family. Everything is covered, static files included. The URL is
deliberately not printed here — it is a billed endpoint, and a public README is
a poor place to advertise one.

```bash
gcloud run services describe shopkeeper --region us-west1 --project shopkeeper-game --format='value(status.url)'
gcloud secrets versions access latest --secret playtest-password --project shopkeeper-game
```

The username is `player`. Both the password and the Gemini key live in Secret
Manager and are injected at run time; neither is in the image or the repo.
`npm run deploy:cloudrun` finishes by running `scripts/verify-deploy.sh`, which
asserts the gate rather than assuming it — a deploy once took the lock off the
door for five minutes and reported success while doing it.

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

## What it looks like

| | |
|---|---|
| ![The sign board and the demand board](docs/screenshots/02-sign-board-and-demand.jpg) | **What you charge, and what the town wants.** The sign board shows what each good costs you beside what you are asking. The board below it is the week's demand: the town has asked after 254 work shirts and this shop has not sold one, because it never learned to make them. |
| ![The town map](docs/screenshots/03-town.jpg) | **The town.** Six places to spend money and an hour's walk to each. The shops are generated per game, boards and blurbs included, and their prices do not move however you ask. |
| ![The progress chart](docs/screenshots/04-progress-chart.jpg) | **Whether you are going to make it.** One chart, one question: what the shop is worth against the pace it has to keep. The series colours were computed rather than chosen — green and red are indistinguishable under deuteranopia. |

`npx tsx harness/demo-save.ts` writes a save nine days into a game, which is
how these were taken.

## Licence

Code is Apache-2.0 (see [LICENSE](LICENSE)). Original content — the written
dialogue, the design and research documents, the item and name pools — is
CC BY 4.0 (see [LICENSE-CONTENT](LICENSE-CONTENT)). There are no bundled
third-party assets; every sound is synthesised in the browser.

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
