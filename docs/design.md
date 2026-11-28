# Shopkeeper — Game Design Document

**Status:** Draft 5 — prices sourced; 6.1, 6.4a, 7, 8.3, 12 revised by calibration; 8.1b and 14.4 added after the Easy-mode calibration failure
**Date:** 2026-09-20
**Name:** Shopkeeper — setting-neutral by design; the first setting is 1880s California

---

## 1. What it is

A business-and-economics game for children. The player inherits an empty general store in a small California town in the 1880s and has one month to prove to the relative who gave it to them that they can run it. Customers come in and ask for things. The player learns how to make those things, buys the equipment and ingredients, sets prices, and watches an automatic ledger tell them whether it is working.

The texture is *Oregon Trail*: simple graphics, simple music, no reflex skill, decisions with consequences. The novelty is that customers are LLM-driven characters the player talks to in short typed exchanges — while a deterministic engine owns every piece of game state.

---

## 2. What it teaches

**Primary**

- Cost of goods vs. revenue vs. profit
- Price-setting: too high drives customers away, too low bankrupts you
- Capital investment and payback — an oven only pays for itself if the town wants pies
- Net worth as distinct from cash in the drawer

**Secondary, seeded but never named**

- Fixed vs. variable costs (rent vs. ingredients)
- Market research: listen before you invest
- Inventory risk: perishables, dead stock, tied-up capital
- Reputation as an economic asset

**Explicitly out of scope:** wages and labour costs, taxes, interest, loans, depreciation schedules, credit.

This is not an arithmetic drill. All figures the player needs are displayed; the game asks them to *reason* about numbers, not compute them.

---

## 3. Framing and opening

The player enters a first name. The game generates a shop name — "Jane's General Store of Rough and Ready, California" — from the name plus a randomised town and a period signage pattern.

Town names, store-name patterns, trade vocabulary and proprietor surnames live in [`data/names.json`](../data/names.json), seeded from the real Gold Rush corpus. That file carries an `easy_ok` flag per entry: real places whose history is not Easy-mode material without context (Chinese Camp, Placerville/"Hangtown") are withheld from ages 7–10 and available with framing in Medium and Hard. It also contains two **invented-town grammars** matching the real corpus's shape, which sidestep curation entirely: a straight one ("Bitter Gulch", "Lucky Crossing") and a **silly one for Easy mode** ("Stinkyville", "Pickle Flat", "Hiccup Hollow").

Easy mode also draws on a **verified-silly list of real camps** — Flapjack Canyon, Chicken Thief Flat, Shirt Tail Canyon, Humbug, Poorman Creek, Red Dog, You Bet. The Gold Rush named its camps after whatever amused the miners, so the funny names a seven-year-old wants are, for the most part, simply **true**. Prefer them to invented ones where they exist. The period's other half — Hangtown, Gomorrah, Drunkard's Bar, Gouge Eye, Devil's Retreat — stays out of Easy.

They choose a difficulty, then read a letter. An aunt, uncle, or other invented relative is retiring, the shop is theirs, five hundred dollars is enclosed, the rent is thirty dollars a month, and the writer hopes to hear of great success. The letter is generated fresh each game within a fixed template so the terms never change but the voice does.

Behind the letter, a small set of public-domain 1880s California photographs (Library of Congress, Calisphere) set the period. Licensing to be confirmed per image.

---

## 4. Core loop

```
Morning   →  check orders due, check stock, plan the day
             ↓
Day       →  spend hours: buy supplies, read at the library,
             produce goods, serve customers at the counter
             ↓
Evening   →  close the sign, go upstairs; ledger updates
             ↓
Month end →  rent falls due; the aunt renders her verdict
```

---

## 5. Time and turn flow

**In-game hours are the budget. Real time is unconstrained.**

The shop day runs roughly 7am to dusk — about eleven working hours. The clock advances when the player *acts*, never while they think or type. This is the central resource-allocation decision and the reason the game has tension without a timer.

| Action | Cost |
|---|---|
| Serving a customer | minutes; effectively free |
| Baking a batch | ~2 hours, and the oven is occupied |
| Trip to a supplier | ~1 hour each way |
| Reading a book at the library | half a day |

Consequences fall out naturally:

- Going shopping means not being at the counter. **The bell rings while you are out and the customer walks on.** This is the clean, legible punishment for over-shopping, and it teaches opportunity cost without the phrase.
- A Saturday order only matters if you have the hours to make the dress before Saturday.

A **"go upstairs to bed"** button ends the day early; otherwise dusk ends it automatically.

### The clock

A mechanical analogue wall clock hangs in the shop, its hands synchronised to the sun crossing the window. Hours spent are visible at a glance — the clock *is* the resource meter.

Historically specified:

- An American **spring-driven "schoolhouse" or "office" regulator** — a long-drop octagonal case, the standard fitting for shops and offices of the period. Ansonia's "Office" and "Regulator A" models ran c. 1880–1915; Seth Thomas made the equivalent in solid oak. Ansonia, Seth Thomas, E. Ingraham, Waterbury and New Haven are all correct makers.
- **Eight-day movement**, pendulum-driven, wound weekly with a key. A small weekly winding beat is available as flavour if wanted.
- **Roman hour numerals on a paper dial**, c. 12 inches. Visible pendulum through a glazed lower door.
- **No second hand** on the main dial.

> **The sun-synchronised clock is not an approximation — it is exactly right.** Before 18 November 1883, American towns set their clocks by the local position of the sun, producing hundreds of different local times. Standard Railway Time arrived that day in the "Day of Two Noons", when clocks were reset mid-day and several cities struck noon twice. A shop clock in 1880–83 California genuinely ran on local solar time.
>
> If the game is dated to 1883, **the Day of Two Noons is available as a scripted in-game event** — the clock jumps, the newspaper explains, and the player has met one of the better small stories in American economic history. Recommended for Medium and Hard; probably noise in Easy.

Rationale for rejecting a real-time clock: it would turn the game into a typing test and punish precisely the seven-to-ten-year-olds it targets, and it would wreck the unhurried conversational core. Optional real-time pressure may be offered in Hard mode (ages 14–18) only.

### 5.1 Working on after dark

The shop shuts, the customers go home, and the player sits up making things for
tomorrow: a few hours by candlelight, slower than daylight work, at the cost of
a few cents of lamp oil.

**The evening follows on by itself.** It was an explicit choice at first —
"light a candle and work on?" — and that is a chore rather than a decision when
it is asked every single night. The oil is charged the first time work is
actually done after dark, so going up to bed early costs nothing.

> Considered and rejected: burning the player's own **candles** from stock.
> It is a lovely thought — make candles, burn candles — but the trades are
> subsampled per game, so a shop that never learned chandlery would have no
> candles and therefore no evening. A core mechanic cannot depend on an
> optional branch. The lamp oil stays a few cents of cash.

The day is shown rather than described: a **strip** across the top with the
daylight and candlelight stretches drawn to scale, the hours used shaded in and
a marker where you are — and it carries the single button that moves the day
on, so there is never a question of what to do next. Beside the feed, a
**window** shows the sun crossing the panes, dusk coming down, and after dark
the candle lit on the sill.

> This exists because of a hole playtesting found. **A customer standing at the
> counter used to wait while the player went out back and made what they had
> asked for.** Nobody waits an hour for a shirt, and more to the point it was a
> way round ever keeping stock — which is most of what the game is about. Work
> in the back room now stops for anyone at the counter, queued or being served.
>
> Closing that hole without the evening would have left the player unable to
> get ahead at all. Making the goods the night before is the honest answer, and
> it is the same lesson from the other side: **stock is something you prepare,
> not something you conjure.**

| | Easy | Medium | Hard |
|---|---|---|---|
| Evening hours | 3 | 3.5 | 4 |

**The evening must fit at least one batch at every difficulty, or the mechanic is a lie.** Measured against the pool, the first numbers did not: a medium batch took 2.77 hours of candle against 2.5 hours of evening, so the feature silently did nothing on two of three difficulties. (Dropping the candlelight penalty gave this more headroom still.) Hard is hard because the town is thin, the equipment dear and the price tolerance tight — not because a button quietly has no effect.

Work goes at the **same rate** as daylight, no customers come, and the other
shops are shut. The evening is simply a few more hours.

> Candlelight was slower at first, which is truer to life and was not worth
> what it cost. It is one more rule for a child to hold, and — found in
> playtesting — the back room went on quoting the daylight figure while the
> engine charged the longer one. A quoted number that is not the number
> charged is worse than no number at all. `Engine.hoursToMake` is now the only
> thing that answers "how long does this take", and the UI asks it rather than
> doing its own arithmetic. Calibration: closing the hole and adding the evening roughly
cancelled, which is the sign that the evening is a fair replacement rather than
a giveaway.

### Session length

Days are deliberately non-uniform. A day with stock on the shelf, a posted sign and no decisions should take about thirty seconds. The five-minute day is the *busy* day.

- Full game: ~65 play days over three months, realistically 3–4 hours.
- **The committed arc is the first month — about twenty days, roughly one hour.** That is where the aunt's verdict lands. Everything past it is an open sandbox.

---

## 6. The economy

### 6.1 Item pool and tech tree

A single **curated pool of roughly 70 historically researched items** — raw materials, equipment, finished goods — with prices anchored to real 1880s sources (digitised Montgomery Ward and Sears catalogues, USDA/BLS price series). Each game **subsamples** that pool: which goods the town wants, which recipes appear in the library, which equipment is on offer.

Every game feels different; nothing drifts. This also lets all artwork be pre-generated once, for the whole pool, in a locked style.

> **Do not synthesise the tech tree at runtime.** It collides with calibration (you cannot tune what will not hold still), with price consistency (the apples-at-2c-and-butter-at-$5 failure), and with art generation.

Historical prices must be **sourced, not recalled** — neither from memory nor from a language model. Every price in the pool carries a citation key defined in `src/content/sources.ts`, and the working is recorded in [`docs/price-research.md`](price-research.md).

As of draft 4, **47 of 51 prices are sourced to a real document**: Montgomery Ward's 1878 catalogue, the 1893 Aldrich Report's 52-year wholesale series, Sears 1897 (a floor, since Sears undercut everyone and post-dates the setting), Sargent & Co.'s 1874 hardware list, an 1880 Chicago druggists' list, and — best of all, because it is the setting itself — **market columns and advertisements from the Sacramento Daily Record-Union and the Daily Los Angeles Herald, 1878–1885**.

Where a California figure exists it wins, because the eastern and mail-order sources are proxies and California was not a cheap place. That distinction is not academic: California retail pine ran about 2c a board foot against Aldrich's eastern wholesale 0.95–1.3c.

Four remain estimated, and the reasons are instructive rather than lazy:

- `pumpkin` — garden produce, carried by no catalogue or wholesale table.
- `charcoal` — **known to be too low, and deliberately left alone.** The only hard figure found is a *wage*: a Sacramento advertisement of March 1885 offering "a man to burn charcoal, 12 cents per sack". That happens to match the placeholder exactly, which makes it a trap rather than a citation — retail must be a multiple of the burning wage. Moving it on a guess would be worse than leaving it visibly wrong.
- `moulds` — rests on a tinware analogy; home candle-dipping was commercially dead by the time Sears was printing.
- `loom` — may be **anachronistic as a purchasable good altogether**. Hand looms were not a normal 1880s catalogue article.

The harness prints the remaining debt on every run.

### 6.2 Price consistency and category balance

Calibration must ensure no category is an automatic win. Illustrative, pending real sourcing:

- A pie with ~11c of ingredients sells at ~25c → **14c profit**. Covering $42/month on pies alone means 300 pies a month. Impossible.
- A simple dress with ~$1.20 of cloth sells at ~$5 → **$3.80 profit**. Eleven dresses a month covers it.

**The goods mix is load-bearing, not cosmetic.** Baked goods are the daily trickle that builds footfall and reputation; a handful of high-value clothing and tool sales pay the rent. This is a legitimately good business lesson and it is what makes the oven-vs-sewing-machine choice interesting — but it must be designed for, not stumbled into.

### 6.3 Currency

Currency is a **system, not a format**: denominations, formatting and parsing live in one module. The roadmap (shillings and pence in 1600s London, mon and ryō in pre-1853 Japan) makes hardcoded decimal dollars expensive later and trivial to avoid now.

Period flavour to verify: California ran on gold coin well after the Civil War, and prices were commonly quoted in *bits* — two bits = 25c. Free authenticity if it checks out.

### 6.4 Suppliers and the town map

Shopping is a **map screen**, not a conversation — this preserves the model budget for customers and makes shopping-list reasoning explicit.

Clicking a shop shows the player facing a proprietor across a counter: the mirror of their own shop, decorated with that trade's wares, with a **sign board the keeper will not deviate from.**

This mirroring is deliberate and load-bearing. The player *experiences being a customer facing a posted price*, which is exactly the perspective they need when setting their own. It is also cheap art — one counter scene, redressed.

Haggling with suppliers is a later Hard-mode feature.

### 6.4a Counter trade and over-the-counter trade

**Most customers never become a conversation.** They read the sign board, take what they want, and put the money down. Only a fraction come to the counter to ask after something, place an order, or argue about a price.

| | Easy | Medium | Hard |
|---|---|---|---|
| Customers per day | 32 | 19 | 9 |
| Of those, conversations | 18% (~6) | 28% (~5) | 40% (~4) |

> This split was forced by calibration and it is one of the more important decisions in the document. The original model gave every arrival a conversation, which capped trade at about eight customers a day — and at that volume **a perfect shop serving every single customer made $23 against $30 of rent.** The game was arithmetically unwinnable at every difficulty. A real Gold Rush general store saw dozens of transactions daily; asking a seven-year-old to type four hundred conversations a month is absurd, but so is a shop that sells eight things a day. Separating wordless trade from counter trade gives realistic volume and keeps conversations meaningful, and it makes the sign board genuinely load-bearing rather than decorative.

A consequence for the UI: the ledger must **summarise over-the-counter trade by day**, not print a line per sale. A well-run Easy month produces over six hundred sales.

### 6.4b Living above the shop

The room upstairs comes with the lease, but the player still has to eat. Once a week the shop's own keep comes out of the drawer: food, and every other week something like soap, firewood, candles or lamp oil.

**The player does not control this.** It happens on its own and adapts to how the shop is doing, judged on both the cash in the drawer and whether the shop is keeping pace with what the aunt is expecting.

| Tier | When | Roughly |
|---|---|---|
| Scrimping | behind the pace, or cash under two months' rent | ~28c/week — beans, cornmeal, salt |
| Plain | just short of pace | ~50c/week — beans, flour, potatoes, lard |
| Comfortable | on pace | ~76c/week — salt pork, eggs, butter, a little coffee |
| Well | comfortably ahead | ~120c/week — beef, butter, proper coffee, fresh produce |

Someone behind the pace eats beans **even if they happen to be holding money**, because they are going to need it.

> This is deliberately small — at most about 80% of one month's rent across a whole month, and usually far less. The point is to complete the picture of a young person running a business on their own, not to add another thing to lose to. It also self-balances: a struggling player automatically scrimps exactly when they need to, which softens the cost at the moment it would hurt most.

Going hungry is **not** a way to lose the shop. If even the cheapest week is unaffordable the player spends what they have. The rent is the only thing that can end them.

Fresh produce appears only in the better tiers and follows the calendar: the game opens in September 1883 and runs to November, so the basket walks from peaches through apples and squash to stored apples going soft. (Which also puts the Day of Two Noons, 18 November 1883, in the third month of a full playthrough.)

### 6.5 Spoilage and seasonality

Perishables (apples, butter, eggs, baked goods) spoil. Without this, the correct play is to buy everything at once and inventory decisions vanish.

Seasonal supplier prices matter little over a three-month game but become an interesting dimension over a full year. Build the hook; tune it later.

### 6.6 Equipment resale

There are no loans, so selling equipment back is the only escape from a softlock (all capital spent on a mill, no money for wheat, rent due Friday). The rate you get depends on **what it is** and **how desperate you look** — which is the whole lesson.

**Base rate, by durability class.** What a thing holds is a property of the thing:

| Class | Rate | Examples |
|---|---|---|
| Sturdy and always wanted | **70%** | Cast-iron stove or oven, anvil, hand tools, barrels, churn |
| Standard | **60%** | Mill, loom, press |
| Complex or niche | **50%** | Sewing machine, specialty equipment |

**The desperation ladder.** Each item sold *within the trailing 30 days* steps the rate down a rung:

| Sale, within 30 days | Rate |
|---|---|
| 1st | base |
| 2nd | base − 10 points |
| 3rd | base − 25 points |
| 4th and after | floor at 30% |

Rungs recover at **one per 14 days without selling**.

> The trailing window is the important part. The mechanic must punish a **liquidation streak**, not a **single correction**. A child who buys the wrong machine in week one and swaps it for the right one is doing good business, and should not be marked for the rest of the game. Lifetime counting would punish exactly the learning behaviour we want.

**Forced sale.** If rent cannot be met, the landlord repossesses and sells, and starts where a voluntary sale ends up:

| Item taken | Rate |
|---|---|
| 1st | 30% |
| 2nd | 25% |
| 3rd and after | 20% |

The landlord takes the **most valuable items first** — fewest items seized, worst value received. Proposed rather than settled; taking the cheapest first would be gentler but teaches less.

**Buying back** is at full list price from the appliance shop. The gap between 60 cents out and 100 cents back in is the point.

**Gossip** (Medium and Hard only; Easy uses the flat base rate with no ladder). Once the player starts liquidating, customers notice: *"I heard tell you sold your oven?"*

> **Gossip affects the resale rate only. It must not further reduce demand.** A struggling player already faces worse prices and less cash; adding a demand penalty compounds into a death spiral no child can climb out of. The dialogue is flavour that makes the price mechanic legible — nothing more.

---

## 7. Demand: the town profile

Customer requests are **not** independent random draws. Each game fixes a **town demand profile** at start — this town eats a lot of bread, needs boots, rarely wants fine clothing — which is revealed gradually through what customers ask for.

This makes early-game *listening* the rewarded skill and turns market research into a real activity. Bad investments still hurt, but the risk becomes **readable** rather than a coin flip.

**Purchase quantity scales inversely with unit value.** A household buys six loaves of bread and one Sunday dress, never the reverse. This is how shopping works, and it is also an arithmetic necessity: with a flat quantity, covering $30 of rent took 98 calico dresses or 4,200 lb of flour against roughly 160 customer visits a month.

Customers also mostly ask after things they could actually pay for, and never for more than their purse holds — otherwise close to half of all visits were wasted on requests nobody could complete.

Difficulty controls two things about the profile:

- **Concentration.** In Easy, customers ask for a narrow set of things, so choosing what business to be in is easy. In Medium and Hard the variety is wider and the signal takes real work to read.
- **Drift.** In Easy the profile is fixed for the game. In Medium and Hard it **evolves over time**, so the town cannot be learned once and then ignored — a shop that stops listening goes stale.

---

## 8. Pricing, cost visibility, and reputation

### 8.1 Show the cost, hide the demand

Cost of goods is **visible**. When a customer asks about an item, the shopkeeper thinks, in a diegetic thought bubble:

> *"the apples, flour and butter in one of these cost me 11c."*

Ingredient cost only — no amortised equipment share, which keeps the number honest and simple. It also appears as a column in the ledger, alongside the sale: *Sold pie 25c · ingredients 11c · **you made 14c**.* This single line carries most of the educational payload.

What stays hidden is **what the town will bear**. That is the part that should require listening.

### 8.1a Reading the town

The fair band stays hidden. What does not is the **evidence** of it: the sign board shows, per item, how many bought and how many looked at the price and walked away today.

> Playtesting found there was no legible way to tell the town thought a price too high — even on Easy. The band itself must stay hidden or the pricing decision evaporates, but a count of who walked is an observation a shopkeeper makes for themselves, and it is the thing that ought to teach the lesson. Two or more walking away from anything also brings a plain line: *"Some of the town looked at your prices today and thought better of it."*

### 8.2 The fair-price band

The engine computes a theoretical cost for every item. The fair-price band is centred on **cost plus a working margin** — illustratively cost × 1.3–1.6, to be calibrated — *not* on break-even.

> A shop selling at break-even earns nothing and dies to rent in month one. Centring reputation on break-even would reward the player for going bankrupt. The band is the lesson; getting it right matters more than almost any other number in the game.

- **Above the band:** customers decline, grow annoyed, return less often. The town thinks you a swindler.
- **Within the band:** customers buy, return, bring business. An honourable, hardworking shopkeeper.
- **Below cost:** customers buy happily, but the town thinks you a fool who will not last the year.

### 8.3 Reputation as mechanism, ledger as score

Reputation is never shown as a number. It surfaces in greeting warmth, customer frequency, willingness to place orders, and eventually in town gossip. The end-of-game epilogue states the town's opinion plainly.

**Standing scales footfall, and this is the load-bearing part.** A town that thinks well of you sends more people through the door; a town that thinks you a swindler stops coming.

> Without this, gouging is simply the better strategy, and calibration proved it: a bot pricing at three times cost converted fewer customers but earned more on each, and since the same number walked in every day regardless, the arithmetic favoured greed. It beat the fair bot 43% to 10% on Easy. Once standing drives footfall, the gouger drops to **0%** — the worst outcome in the game. The two scores now agree instead of competing.

### 8.1b The demand board

**"What people ask for" is a first-class screen, not a statistic.** It lists,
for the last week, every good the town asked after: how many were wanted, how
many sold, how many walked on seeing the price, and how many were missed —
separating "you had none" from "you had them and chalked no price".

It is observation, never an oracle. It reports what standing behind a counter
tells you and says nothing about the hidden fair band. But the *too dear*
column is the evidence of that band, and it is the answer to the complaint that
a player cannot tell when the town thinks they are charging too much: a few is
the cost of doing business, a column of them means come down.

Counts are in goods, not callers, so the columns are in the same units.

Without it the game was unwinnable by a beginner and nobody noticed for weeks
(14.4).

**A short shelf is not an insult.** Customers who ask after something the shop has not got leave with essentially no loss of regard. This also came out of calibration: one person cannot make everything a town wants, so most visits end in "not stocked", and charging regard for each of them halved footfall over three weeks purely for the crime of being a small shop — an unrecoverable death spiral. What costs standing is **overcharging and breaking promises**, not running out of buckets.

### 8.4 The sign board binds

Prices posted on the window sign board are **binding**. Conversation may discount from them but never exceed them.

This does real work: it teaches posted-price thinking, it mirrors the supplier sign boards, and it collapses the model's adjudication surface from "negotiate a price" to "confirm a quantity."

**Listing costs no time** — chalking a board takes moments — and the board holds roughly **20 items**, enough that its size is never a practical constraint. The interesting decision is *what to make and what to charge*, not how to ration sign space.

---

## 9. Production, recipes and the library

Production consumes **time and equipment**, never money-as-labour. Select a known recipe, consume inputs, occupy the equipment for N hours. One click.

The player begins with **three known recipes in every difficulty**. What changes with difficulty is not starting knowledge but how legible the town's wants are (see §7 and §12).

Further recipes are learned by reading books at the library — half a day each, possibly a small fee. Customer requests act as the hint system: someone asking for an apple pie surfaces a *Baking* book on the library shelf.

**What you would need.** The back room works out the shopping: say how many of something you want to make, and it gives the batches, the hours, the equipment you lack, and what to buy — need against what is on the shelf, grouped into trips, with the cost of each. It follows the chain down through anything that cannot be bought, only made. A button hands the list straight to that shop's counter with the basket filled.

> Arithmetic across four ingredients, what is in stock and what is put by for an order is bookkeeping, not judgement. The decisions the game is about are what to make and what to charge. It counts only stock that is actually free, so goods promised to somebody are never quietly spent on the plan, and it shows the **hours** beside the money because hours are what the shop actually runs out of.

**The journal shows a known recipe's full dependency tree, including equipment, before the player invests.** Buying an oven and only then discovering you also need a mill is a frustration trap, not a lesson.

---

## 10. The journals

Three are written by the system and the player never edits them. The fourth is the player's own.

1. **Recipe journal** — everything copied from books read, with full dependency trees.
2. **Financial ledger** — every expense and every sale, with ingredient cost beside each sale, running monthly and grand totals. This is the primary score.
3. **Order book** — customer orders with due dates, and what has been **put by** for them.

   **Orders are filled first, automatically.** Whenever goods reach the shelf — made or bought — whatever is owed is set aside before anything goes up for sale, soonest due first. Goods put by are counted separately from goods for sale, so the shelf can hold eight pounds of rice of which six are spoken for.

   > This began as a button the player had to press, and playtesting showed the obvious: a child who does not notice it loses orders to passers-by while the goods sit in plain sight. The default is now the safe one, and the interesting decision is the other way round.

   The player may still sell what is put by, but has to choose **whose order** to take it from, and is told the customer's name and the day it falls due: *"6 lb of rice for Silas Ehrman, due day 3 — tomorrow."* Breaking a promise should be a decision about a person, not a shelf.

   A promise can also be **written down by hand**, from the counter, without the model proposing it. Playtesting found the failure this prevents: the model agreed to a future delivery, omitted the due date, the whole proposal was discarded as malformed — and the player was left having agreed to something with nothing in the book and the customer still standing there. Same principle as naming a price: the player can always do it deterministically. **Orders due must be surfaced at day-start and in the back room.** Forgetting an order should be a business failure, not a memory test.
4. **Diary** — the player's own, and the only writable one. At the close of each day the model drafts a short first-person entry from what actually happened: *"Sold four loaves before noon. Mrs. Pascoe asked after a blue dress for Saturday and I have not the cloth for it."* The player may read it, edit it, rewrite it, or simply keep it.

The diary is not scored and drives nothing mechanically. It exists because a child who narrates their own week of trading is consolidating the lesson, and because the accumulated diary is the thing worth keeping at the end. It is also the safest possible place for generated prose: it reports only events the engine already recorded.

A charts screen shows income, expenditure and balance over time. These are not called income statements or balance sheets, but the shapes are the shapes.

---

## 11. Winning, losing, scoring

### 11.1 Rent — every month

**Rent falls due on the first of every month — day one included — and missing it ends the game.** This is the one hard constraint and it never relaxes.

> Charging from day one matters more than it looks, and testing caught it. The month-1 verdict lands at the close of day 20. If the first rent were not due until day 21, a player could trade nothing at all for a month, still hold exactly $500, and pass the aunt's test — reintroducing the reward-for-inaction that the net-worth rule exists to remove. It is also the truer lesson: the fixed cost starts the moment you take the keys.

If cash on the first is short of the $30, the player is not evicted outright: the landlord **repossesses and sells equipment at 30% falling to 20%** (§6.6) until the rent is covered. Only if total liquidation still cannot cover it are they turned out.

This teaches something real and slightly brutal: **owning valuable things is not the same as being able to pay on Friday.** A shop can be asset-rich and still lose its lease.

### 11.2 The aunt's verdict — end of month 1

The month-1 test is *additional* to making rent, and applies only to month 1. At roughly day 20:

> **cash + stock (at what you paid) + equipment (at what you paid) ≥ $500**

Everything the player owns is counted, not just the cash drawer.

> A "survive and pay the rent" test would be passed by buying nothing, selling nothing, and finishing with $470 — rewarding inaction, and failing a player who invested $200 in an oven and had a slow three weeks. Counting net worth fixes this and makes buying a $20 oven *net-worth-neutral on the day you buy it*: you traded cash for an oven, you did not lose $20. That is one of the most valuable ideas the game can hand a nine-year-old, and it plants the balance-sheet concept without naming it.

Illustrative check: 5 customers/day × 20 days, ~70% converting at a ~$1.20 basket ≈ $84 revenue, ~50% margin ≈ $42 gross profit, less $30 rent ≈ **$12 net**. Tight but positive — that reads as the *medium* calibration. Easy mode likely needs 7–8 customers/day and a wider tolerance band for "any reasonable strategy works" to be true.

### 11.3 After month 1

Play continues as a sandbox. Milestone prizes at three months and twelve months.

**Later months carry no profit requirement.** The player may run the seed money down and absorb losing months — that is a legitimate strategy, and sometimes the right one while an investment matures. Rent is the only thing that can end them.

At the twelve-month horizon, equipment and stock are valued at a **liquidation discount** rather than at cost. The gap between the two valuations is itself a later lesson.

### 11.4 Losing

Rent unpayable even after forced liquidation → game over. Rewind is always available.

### 11.5 High scores

Separate boards per horizon (1 month / 3 months / 12 months), scored on net worth. Local-first; a shared board is a later phase and brings name moderation with it.

**Rewound games are marked, with the rewind count shown.**

---

## 12. Difficulty

Presented as one slider. **Four independent knobs underneath** — a teacher may want sanitised content with medium economics, and a fourteen-year-old may want full typing with easy numbers. Cheap to separate now, expensive to untangle later.

| | **Easy** (7–10) | **Medium** (10–14) | **Hard** (14–18) |
|---|---|---|---|
| **Economy** | Any reasonable strategy works: high footfall, wide price band, cheap equipment | Requires thought | Nearly impossible |
| **Demand** | Narrow and fixed — easy to see what to sell | Wider; drifts over time | Wide, noisy, drifts faster |
| **Resale** | Flat base rate; no desperation ladder, no gossip | Ladder and gossip active | Ladder and gossip active |
| **Starting recipes** | 3 | 3 | 3 |
| **Interaction** | Quick-reply chips, number pad, generous parsing | Mixed | Free typing throughout; haggling |
| **Content** | Heavily sanitised | Real history, carefully bounded | Real history, including hard material |
| **Time** | Generous hours, fast production | Standard | Tight hours, slow production; optional real-time pressure |

---

## 13. Conversation and adjudication

### 13.1 The engine owns state; the model never touches it

The model plays a character and **proposes** a structured action:

```json
{ "intent": "agree_sale", "item": "apple_pie", "qty": 2, "unit_price": 0.25 }
```

The deterministic engine then validates stock, price consistency with the sign board, and the customer's purse, and only then commits — moving inventory, adding coin to the register, firing the sound effect.

Without this separation, a child typing "you owe me a thousand dollars" eventually works.

### 13.2 Input handling

- **Deterministic number extraction first**, model as fallback. Most player utterances are a price or a quantity.
- **Quick-reply chips alongside free text** in Easy mode; the target demographic types slowly.
- Generous spelling tolerance throughout.
- **Never show a spinner.** Latency budget must assume a child's patience.
- Speech in both directions replaces typing in a later phase, and is the real answer for the youngest players.

### 13.3 Customer memory and orders

Customers persist across days: regulars, grudges, remembered orders. "Can you have a blue dress for me on Saturday?" writes to the order book and the customer returns on Saturday expecting it.

### 13.4 Model selection

> **Superseded, 2026-11-19.** The game runs on Anthropic's Claude Haiku 5.5.
> Google's Gemini terms bar generative AI in a service likely to be used by
> under-18s (§15, README, `docs/child-safety.md`), which is disqualifying for
> this game whatever the price. The reasoning below is kept as it was written
> and is no longer the plan. The costs it declined to guess are now measured:
> ~2,115 input and 78 output tokens per counter exchange.

**Start with Gemini 3.8 Flash and do not optimise for cost yet.** Get the skeleton built and the headless calibrations running first; token cost per game is not knowable until the harness reports real conversation volume, and guessing now would be guessing.

Cost estimation and model selection become a real task once the harness exists — at which point a cheaper class (Flash Lite) may well serve for routine customer chat. **Any model ID must be verified against live provider documentation at the time it is chosen, never from memory.**

**The API key is server-side only, behind a proxy endpoint. It must never reach the client bundle.**

---

## 14. Architecture

### 14.1 Event sourcing from day one

Rewind-to-any-date requires it, and retrofitting is expensive.

- Seed + ordered event log + daily snapshots
- Customer memory and conversation history live *inside* replayable state

**Scrubbing must never re-run the model.** The event log stores resolved structured outcomes *and* the conversation transcript as data, so rewinding is pure state reconstruction with zero API calls. Playing *forward* differently from day eight generates new calls, which is correct and expected.

### 14.2 Shape

- **Simulation core: pure TypeScript, zero framework and zero rendering dependencies.** Deterministic, fully testable headlessly, and directly drivable by the calibration harness.
- UI shell: **React**.
- Build: a **portable static bundle** with no host-specific coupling. Deployment target is deliberately unfixed — Firebase Hosting, GitHub Pages or anything else should be a config change, not a migration.
- Persistence: browser-local for phase 1; Firestore later for game history and shared high scores. The persistence layer sits behind an interface from the first commit so this swap stays cheap.
- Autosave: continuous, a natural consequence of the event log.

### 14.3 Calibration harness

Drives the headless sim with scripted player strategies (naive, greedy, cautious, optimal) across many seeded subsamples of the item pool, and reports:

- Win rate per difficulty — Easy should approach 100% for any non-absurd strategy; Hard should approach zero
- Category dominance — is one product line always the winning answer?
- Time-to-first-sale, capital-lockup, softlock frequency
- Distribution of month-1 net worth

This runs on every change to the item pool or the difficulty knobs.

### 14.4 The harness must include a beginner, or it measures nothing

The most expensive calibration error in the project's history was not a number.
For weeks the sweep reported **95% on Easy** and the setting was declared
calibrated. Two real games on Easy were lost.

Every scripted player read demand straight out of the event log — every
arrival, every day, perfectly remembered. The game gave the player no way to
obtain that. Four callers in five are wordless (6.4a), so most of the town's
demand arrived as a line in a feed that scrolled away. The bots were not
playing the game; they were playing the simulation.

A bot restricted to the customers it personally spoke to won **0% of months on
Easy**. An ablation over 80 seeds isolated it beyond argument:

| Beginner, one habit changed | Easy |
|---|---|
| can only see who they served | **0%** |
| everything else competent, still cannot see demand | 4% |
| can see the week's demand | **66%** |
| …and buys three days of supplies at a time | 83% |

Nothing else came close. Chalking prices reliably was worth 2 points; working
the evening, 3. The difficulty was never in the numbers. It was in the
blindfold.

Two rules follow, and they are general:

1. **A scripted player may only use information the interface actually shows.**
   A bot with privileged access measures the designer's understanding of the
   game, not the player's experience of it.
2. **The beginner is the calibration.** `novice` (reads the demand board,
   ignores every other hint) and `learner` (also acts on the two warnings the
   shop displays) are asserted in `harness/calibration.test.ts` alongside the
   competent bots. `blindfolded` is kept as a tripwire: it must stay at 0%, and
   if it ever passes, no other figure in the sweep is to be trusted.

The fix was not to soften Easy. It was to build the thing the design had
claimed since draft 1 — that listening is the rewarded skill — and had never
actually given the player: the **"What people ask for"** board (8.1b), and a
plain count on the town screen of who rings the bell while the shop is
unattended.

---

## 15. Content and safety

A child typing freely to an AI character requires input filtering, a tightly constrained persona, and output bounds.

**1880s California is a content minefield.** The Chinese Exclusion Act is 1882. "Historically plausible local news" generation will wander into lynchings, anti-Chinese violence and Native displacement without being asked to.

Phased position:

- **Phase 1 (development):** open-ended generation, strict guardrails, single-user, not public.
- **Easy mode (7–10):** heavily sanitised. Curated headline and customer sets written and reviewed at build time.
- **Medium and Hard:** grappling with real history is a genuine feature, carefully bounded.
- **Before any public launch:** curation or hard guardrails are a blocker, not a nice-to-have.

---

## 16. Art and audio

- Not quite 8-bit; simple, flat, limited palette, minimal or no animation
- One **locked style prompt plus reference images**; consistency across ~70 items matters more than any individual piece
- **Pre-generated for the whole item pool** — never at runtime (cost, latency, consistency)
- Scene templates: back room, own counter, supplier counter (mirrored), town map, library, letter, ledger, charts
- Simple period music; a shop bell; a cash-register sound on every completed sale

---

## 17. Later phases

- Newspaper boy visible through the window, with a daily headline — fictional local colour and real history, always period-plausible
- Two-way speech replacing typing
- Supplier haggling (Hard)
- Alternative settings: pre-1853 Japan, 1600s London, 1920s New York, **2020s San Francisco**, **2050s Moon colony**. The last two matter architecturally: they confirm that nothing in the engine may assume a historical period, a physical high street, or a coin-based currency.
- Shared high-score board
- Full-year play with seasonality

---

## 18. Open questions

1. Is the forced-liquidation-at-30% rent mechanic right, or should a missed rent simply end the game?
2. Does the game date itself to 1883 specifically, in order to use the Day of Two Noons?
3. Is the diary worth surfacing at the end as a keepsake artefact (printable, exportable)?
4. Which library book categories exist, and how many recipes does each contain?
5. Does the player choose their three starting recipes, or are they dealt?

---

## 19. Decisions taken as settled

| Decision |
|---|
| Fair-price band centred on cost **plus a working margin**, not on break-even |
| Ingredient cost is **visible** (thought bubble + ledger); demand and tolerance are **hidden** |
| Time is the production constraint; no labour costs |
| Item pool and tech tree are **pre-generated and curated**, subsampled per game |
| Three months of play, five days a week, ~65 play days |
| Success is tested at **end of month 1** on **net worth ≥ $500**; play continues afterwards |
| Town demand profile is fixed per game and discovered through play |
| Prices historically sourced, in period currency; calibrated so no category is an automatic win |
| LLM proposes; the deterministic engine validates and commits |
| Event sourcing from day one; rewinds marked and counted on the score board |
| Difficulty is one slider over four independent knobs |
| Constrained interaction in Easy, free typing in Hard; speech later |
| Suppliers via a town map with fixed, binding sign boards |
| The player's own sign board binds prices |
| A customer at the counter stops all work in the back room; goods are made the night before, not to order |
| The shop may be worked on after closing, by candlelight, slower and for the price of lamp oil |
| The player's own keep comes out weekly, adapts to how the shop is doing, and is never something they control |
| Content open-ended in development; curated for Easy; hard guardrails before public launch |
| State browser-local in phase 1; Firestore later |
| Project name is **Shopkeeper**; React; portable static build with deployment target unfixed |
| Rent is due every month and missing it ends the game; the month-1 profit test is an *extra* requirement, not the only one |
| Voluntary resale is 50–70% by durability class, stepping down with each sale in a trailing 30-day window and recovering over time; forced repossession runs 30% down to 20% |
| Desperation gossip affects resale price only — never demand, to avoid a death spiral |
| Wall clock is an 1880s American 8-day schoolhouse regulator, Roman numerals, synced to local solar time |
| Player begins with 3 recipes in every difficulty; difficulty varies demand *concentration and drift*, not starting knowledge |
| Sign board holds ~20 items and costs no time to change |
| A model-drafted daily diary entry, editable by the player, is a fourth journal and is not scored |
| Gemini 3.8 Flash to start; cost estimation and model selection deferred until the harness runs |
| Name pools generated and recorded in `data/names.json`, with an `easy_ok` curation flag |
| 46 of 51 prices sourced to period documents; the 5 remaining gaps are documented rather than guessed |
| Customers have a demand curve, not an accept/reject roll, so a dear price costs part of a basket |
| Politeness is a small multiplier on that curve, model-judged per conversation, never a licence to overcharge |
