# Method: pricing a period and building a tech tree from it

**Written:** 2026-09-20
**Scope:** how the 1880s California economy in `src/content/pool.ts` was arrived at, what went wrong on the way, and how to do it again for another setting.

The roadmap runs from 1880s California through 1600s London, pre-1853 Japan, 1920s New York and a 2050s Moon colony. Each of those needs the same two jobs done: find prices that are true and consistent, and assemble them into a tech tree a child can actually run a shop with. This is the record of how it was done once, so the second time is cheaper and the fifth time is routine.

---

## Part 1 — Pricing

### 1.1 The rule that makes everything else work

**Every price carries a citation key, and the key is honest about what kind of evidence it is.** `src/content/sources.ts` holds the keys; every item in the pool names one; `unsourced()` lists what still says `estimated`, and the calibration harness prints that list on every run.

This matters more than it sounds. Without it, a pool of 51 numbers is indistinguishable from a pool of 51 guesses six weeks later, and nobody can tell which figures are safe to build balance on.

Three grades, and they must not be blurred:

| Grade | Means | Example |
|---|---|---|
| **Direct** | A period document states this price for this thing | Tallow: *"per lb raw 7c"*, LA retail meat market, 9 Dec 1881 |
| **Derived** | Computed from a sourced neighbour by a stated relationship | Nail rod = 1.25 × the sourced bar-iron retail, because it was a semi-finished bar carrying a premium |
| **Estimated** | Informed guess, NOT sourced | Candle moulds, from a tinware analogy |

A derivation is only legitimate if the anchor is named and the arithmetic is written down. "About a quarter more than iron" is a guess wearing a costume.

### 1.2 The source hierarchy

Prefer, in this order:

1. **Local market columns and advertisements from the actual place and decade.** For us: the *Sacramento Daily Record-Union* and *Daily Los Angeles Herald*, 1878–1885. This is the best evidence there is and it beats everything below it.
2. **Regional or mail-order catalogues from the period.** Montgomery Ward 1878. Runs roughly 10–15% under a country-store shelf price.
3. **National wholesale series.** The 1893 Aldrich Report's Table XI gives continuous US wholesale prices 1840–1891. Excellent for trends and for goods no shopkeeper advertised. Needs a retail uplift, stated.
4. **Later catalogues used as a floor.** Sears 1897 post-dates the setting and Sears undercut everyone, so its prices are a *lower bound* on 1880s California, never a midpoint.
5. **Manufacturers' lists.** Sargent & Co. 1874 hardware. Good for things retail never quoted.

**Where a local figure exists, it wins.** This is not pedantry. California retail pine ran about 2c a board foot against Aldrich's eastern wholesale 0.95–1.3c — the proxy was out by nearly half, in a direction that mattered.

### 1.3 Routes that work, and dead ends

Recorded because these cost hours to find.

**Chronicling America (Library of Congress) — the working route:**
- Search: `https://www.loc.gov/collections/chronicling-america/?q=…&dates=1878/1885&fa=location_state:california&dl=page&fo=json`
- Full OCR: the **ALTO XML on `tile.loc.gov/storage-services`**

Dead ends: the old `chroniclingamerica.loc.gov/search/pages/results/` JSON API is retired (308 → 404); `www.loc.gov/resource/…?st=text` is Cloudflare-blocked; and `tile.loc.gov/text-services/word-coordinates-service` **strips digits and dollar signs**, which makes it silently useless for prices.

**archive.org:** full text lives at `https://archive.org/download/<id>/<id>_djvu.txt` — but not always. The 1878 Ward's OCR is at `Recno57041_djvu.txt`, *not* the item identifier. Check the file listing rather than assuming.

**Blocked:** the 1895 Ward's catalogue is lending-restricted (HTTP 401 to scripted fetches). HathiTrust hard-403s. CDNC (cdnc.ucr.edu) sits behind an interactive Cloudflare check — it carries the *Pacific Rural Press*, which ran implement and hardware price lists the newspapers did not, so it remains the best unopened door.

### 1.4 The five traps

Each of these bit us.

**1. OCR eats fractions.** 1880s small-type price tables render `½` and `¼` as `J`, `j`, `i` or `{`. *"Bar Iron, 3W«3Ic"* is a 3-to-4 cent range. **Use only figures whose integer part is unambiguous**, and say in the note that the fraction was lost.

**2. Interleaved columns.** The Aldrich tables are three-column and OCR interleaves decades, so a year can end up beside the wrong price. **Check date/price pairing by eye for every figure used.** Doing this changed one of our answers: lye moved from a Sears 1897 number to a correctly-dated 1880 druggists' list.

**3. Wholesale is not retail.** A barrel price divided by its weight is a wholesale unit cost. A country store marked up roughly 1.6×. State which you are quoting and which you applied.

**4. A wage is not a price.** The only hard charcoal figure we found was an advertisement offering *"a man to burn charcoal, 12 cents per sack"*. That is what you pay the burner, and retail must be a multiple of it — but it happened to match our placeholder exactly, which made it a **trap rather than a citation**. Charcoal is still `estimated`, and the note says it is probably low. *Leaving a figure visibly wrong beats moving it onto false evidence.*

**5. The unit can be wrong, not just the number.** Candle wicking was priced at 2c per *yard*. Candle wicking was never sold by the yard — that is lamp wicking, a different article. Ward's gives "8 balls to the pound" and Sears 22c/lb, so it is 3c per **ball**. **When a price looks odd, question the unit before the number.**

### 1.5 Consistency checks

A pool of individually-sourced prices can still be collectively absurd. Three cheap checks:

- **Wage anchors.** Everything should sit sensibly against what people earned. Ours: a Tombstone gold miner $4/day (1884), a ranch hand $30/month, a schoolteacher about the same. A cook stove at $18 is four and a half days of a miner's wage. Rent is $30/month — a ranch hand's entire month.
- **Cross-checks between branches.** Our forge ($14) plus anvil ($10.50) comes to $23, within 8% of Sears' own advertised $25 bundled smith's outfit. That agreement was not designed in; it is evidence the two independent sourcings are sound.
- **Recipe yield against period practice.** The candle recipe implied one pound of tallow yielding 24 candles when the trade managed **8 to the pound**. Three times the historical yield, and it had been sitting there unnoticed. **Check what recipes imply about physical yields, not just what inputs cost.**

### 1.6 The verification checklist

For each item: is the unit the one the trade actually used · is the figure wholesale or retail and does the note say which · does the OCR support the integer part unambiguously · is the year right · does it sit sensibly against the wage anchors · if derived, is the anchor named and the arithmetic written · if estimated, does the note say what would settle it.

**Never ask a language model for a historical price.** It will produce a plausible number with a plausible citation and you will not be able to tell. Models are for *finding and reading* documents.

---

## Part 2 — Building the tech tree

### 2.1 Shape

```
raw material ──┐
raw material ──┼─→ [recipe: hours + equipment] ─→ finished good ─→ customer
raw material ──┘
```

Four kinds of thing: **raw materials** (bought from a supplier, have a list price), **equipment** (bought once, has a durability class governing resale), **recipes** (inputs + equipment + hours → output), **finished goods** (made, no list price; cost comes from the recipe). Goods can be intermediate — milled flour is made from wheat and then baked into bread.

Recipes are grouped into **trades**, each taught by one library book. A game gets a random subset of trades (3 on Easy, 5 on Hard), and worldgen pulls in every item those recipes need, transitively.

### 2.2 The arithmetic has to close before anything else matters

**Do this before writing a single recipe.** Ours did not close, and the harness had to tell us.

Compute the **ceiling**: a shop that serves every single customer perfectly, ignoring time and capital. Then compare it to the fixed costs.

> Our first pass: a perfect shop made **$23 over 20 days against $30 of rent**. The game was arithmetically unwinnable at every difficulty, and no amount of tuning inside those numbers could have fixed it.

The levers, in the order worth pulling:

1. **Transaction volume.** Ours was capped at ~8 customers/day because every arrival was a conversation. Splitting wordless over-the-counter trade from counter conversations took it to 39/day on Easy without asking a child to type any more.
2. **Purchase quantity scaled inversely to unit value.** A household buys six loaves and one Sunday dress. With a flat quantity, covering rent took 98 dresses or 4,200 lb of flour.
3. **Purse sizes.** 45% of our visits were customers asking after things they could not afford — nearly half the town's trade wasted.
4. **Margin band.** Last resort: it is the most historically constrained number you have.

### 2.3 Hours are the binding resource, not money

A one-person shop runs out of day long before it runs out of capital. This has consequences that should be designed for, not discovered:

- **Rank goods by margin per hour, not margin.** A Sunday dress at $2.27 over 4.5 hours beats an apron at 11c over 45 minutes, and both beat bread.
- **Resale of bought stock costs no hours at all**, so it scales without limit while everything made is capped. A steady grocery counter funding a capacity-limited workshop is a real and teachable structure — lean into it.
- **A trade whose goods are cheap can never pay the rent**, however popular. Bread at 1.5c profit needs 300 sales a month.

### 2.4 The value ladder

Every setting needs goods at several scales, or the shop cannot work:

| Tier | Role | Ours |
|---|---|---|
| Daily pennies | footfall, habit, reputation | bread, candles, nails |
| Weekly shillings | the steady middle | aprons, shirts, buckets |
| Occasional dollars | **pays the rent** | Sunday dresses, quilts, hoes |

The high-margin, low-frequency item is load-bearing. Design it in.

### 2.5 Closure and anachronism

**Closure:** every recipe input must be purchasable or makeable within the generated world, and every purchasable item must have a supplier that exists in it. Asserted over 25 seeds in `engine.test.ts`.

**Anachronism runs both ways.** A price can be sourced and the *item* still be wrong. Hand-weaving cloth at home was obsolete in 1880s California — this is the era of industrial mills, cloth was bought — and the loom was not a normal catalogue article. We cut the whole weaving branch. It was also the branch calibration flagged as most likely to be over-profitable, which is not a coincidence: **an activity nobody was still doing usually has odd economics because the real economy had already routed around it.**

### 2.6 Calibrate, and assert the result

Scripted players across many seeds, with targets:

| Play | Target |
|---|---|
| Earnest making, Easy | ≥ 80% pass |
| Earnest making, Medium | 25–60% |
| Earnest making, Hard | ≤ 20% |
| Gouging at 3× cost | ~0% — **greed must not win** |
| Selling at cost | ~0% |
| Doing nothing | 0% |
| Spread between best and worst trade | < 40 points |

These live in `harness/calibration.test.ts`, so a pool change that breaks the curve fails the build.

**Two findings from ours worth carrying forward:**

- **Gouging beat fair pricing 43% to 10%** until reputation drove *footfall*. Converting fewer customers at a higher margin wins whenever the same number walk in regardless. The feedback loop has to close through volume.
- **Running out of stock must not cost reputation.** One person cannot make everything a town wants, so most visits end "not stocked"; charging regard for each halved footfall over three weeks purely for the crime of being a small shop. Overcharging and broken promises cost standing. A short shelf does not.

---

## Part 3 — Porting to a new setting

1. **Research wages first.** Everything else is judged against them.
2. **Find the local price columns** before reaching for catalogues. Identify the working API route and record it here.
3. **Price ~40 raw materials and ~10 pieces of equipment** across the value ladder. Grade every one.
4. **Draft 6–8 trades**, each a book, 3–5 recipes, one or two pieces of equipment.
5. **Check yields against period practice**, not just input costs.
6. **Compute the ceiling.** If a perfect shop cannot clear the rent with room to spare, fix volume and quantities before touching margins.
7. **Run the harness.** Tune to the targets in 2.6.
8. **Audit for anachronism** — is this an activity someone in this place and decade would actually have done for money?
9. **Record the null results.** "We searched 105 pages across six query formulations and the anvil is not there" is worth as much as a price.

### Setting-specific notes for the roadmap

- **1600s London / Edo Japan:** non-decimal currency. The money module already treats currency as data with denominations; the sourced wool prices we cut with weaving are kept in `price-research.md` in case hand-weaving belongs in *those* settings, where it plainly does.
- **1920s New York / 2020s San Francisco:** the value ladder compresses and services appear. The "hours are binding" rule may invert where the bottleneck becomes rent or capital instead.
- **2050s Moon colony:** no historical sourcing possible, so the discipline has to come from internal consistency — pick an energy or mass unit and derive everything from it, and say so in `sources.ts` as a fourth grade.
