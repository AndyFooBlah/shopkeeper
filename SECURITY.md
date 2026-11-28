# Security

Shopkeeper is a hobby project — a game for children, written in evenings and
maintained by one person. There is no on-call rotation and no bounty, and this
page says plainly what that means for a report.

## Reporting something

Email **andybrook@gmail.com** with `shopkeeper` in the subject line. Say what
you did, what happened, and what you expected; a diff or a `curl` command is
worth more than a paragraph.

Please do not open a public issue for anything that would hand somebody a
working attack before it is fixed. Anything else — a bug, a wrong price, a
customer who says something odd — belongs in a public issue, where it is more
use to everybody.

Expect a reply within a few days. Expect a fix for anything in the first list
below, and a straight "known, and here is why" for anything in the second.

## What is worth reporting

The attack surface is small, and these are the parts of it that matter.

**A way to get the API key out of the server.** The key is read only by the
Node process that serves `/api/*`, and it must never reach the browser, a log,
a build artifact or an API response. `npm test` builds the real bundle with a
canary key in the environment and fails if any trace of it — or even the name
of the variable — appears in the output. A hole in that is the most serious
thing this project has, because a scraped key is somebody else's bill.

**A way to make one request cost more than one request should.** Every field
that reaches a prompt is length-bounded in `server/handler.ts`, because a
limiter that counts calls does not bound the size of one. An unbounded path
into a prompt is a cost bug and is treated as a security bug.

**A way past the engine's validation.** The model may propose a sale; it
cannot make one. Every proposal is re-checked against the shelf, the purse,
the sign board and the price the player actually typed, and anything malformed
becomes "nothing was agreed". A conversation that moves money or stock without
the engine agreeing is a real finding.

**A way past the playtest gate**, or a way to widen the one public path in
`server/auth.ts` beyond `/child-safety.md`.

**Anything a built bundle ships that it should not** — a key, a token, an
absolute path from the machine that built it, a source map pointing somewhere
private.

## What is already known

These are design decisions, written down here so nobody spends an evening
reporting them. They are also all in the README, under "Before you host this
for anyone else".

- **The rate limiter is a global counter in process memory.** It is therefore
  per instance rather than per user, and an autoscaling host multiplies it.
  Saturating three instances is roughly $5/hour. A hard spend cap on the key
  is the real control, and a per-user limit is the improvement.
- **The playtest gate is HTTP Basic with one shared password.** It is access
  control for a half-built game, not a user system: no accounts, no sessions,
  nothing stored about who opened it. Identity-Aware Proxy is the upgrade path.
- **The GCP project id, region and Workload Identity provider are in the deploy
  configuration.** Those are identifiers, not credentials. The federation is
  bound to this repository, and possessing the names grants nothing.
- **The container runs as root.** It should not, and that is on the list.
- **The page loads three typefaces from Google Fonts**, which is the only
  third-party request the game makes. `docs/child-safety.md` discloses it and
  `LICENSE-CONTENT` says how to self-host them.

## Not a security report

Two things route elsewhere, and both get there faster without me.

**Something the model said.** If a customer in this game produces something a
child should not read, Anthropic want to know directly:
`usersafety@anthropic.com`. Tell me too, because the system prompt in
`server/prompts.ts` is mine to fix, but theirs is the faster route.

**Child sexual abuse material.** The route is the National Center for Missing
and Exploited Children, at `report.cybertip.org`. This game has no
user-to-user contact, no uploads and no image generation, so it has no surface
for it, but the route belongs on this page regardless.

`docs/child-safety.md` is the fuller account of what the AI does, what is sent
and what is never kept. It is written to be handed to a parent.
