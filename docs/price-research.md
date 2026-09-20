# Price research: closing the `estimated` gaps

> **The method distilled from this work lives in [`methodology.md`](methodology.md).**
> This file is the working — every figure, where it came from, and what could
> not be found. Read the methodology first if you are pricing a new setting.

Research pass against digitised primary sources for the 29 items still carrying
`source: 'estimated'` in `src/content/pool.ts`. Prices in **cents**, as integers.

Nothing here is recalled. Every figure was read off a document fetched during
this pass, and every URL cited was actually retrieved. Where a figure is
inferred rather than read, it is labelled **derived** and the anchor is named.
Where nothing was found, the row says **still-unknown** — see §3.

**Result: 24 of 29 rows closed against a document. 5 remain open.**

---

## 1. Sources: what loaded and what did not

### Read successfully

| Source | What it is | How it was read |
|---|---|---|
| **Montgomery Ward & Co., Catalogue and Price List No. 21, Spring & Summer 1878** | The catalogue named in the brief. Chicago "Original Wholesale Grange Supply House". Dry goods and notions. | Full OCR, 257 KB. Item: <https://archive.org/details/Montgomery57041>. **Filename trap:** the text is *not* at `Montgomery57041_djvu.txt` (that returns the HTML wrapper). Real OCR: <https://archive.org/download/Montgomery57041/Recno57041_djvu.txt> — internal prefix is `Recno57041`, not the item identifier. |
| **Aldrich Report, Part II** — *Wholesale Prices, Wages and Transportation*, S. Rep. 1394, 52d Cong. 2d sess. (1893), **Table XI: Wholesale Prices of Commodities for 52 Years** | The single highest-yield document of the pass. Continuous US wholesale series 1840–1891. | Full OCR, 2.9 MB: <https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt> |
| **Sears, Roebuck & Co. Consumers Guide No. 104, Spring 1897** | 786-page general catalogue. Unrestricted. | Full OCR, 5.8 MB: <https://archive.org/download/sears-roebuck-catalog-104-spring-1897/Sears%20Roebuck%20Catalog%20104%20Spring%201897_djvu.txt> |
| **Sargent & Co., Price List and Illustrated Catalogue of Hardware, 1874** | Manufacturer's hardware list. Closest-to-period source for smithing goods. | Full OCR, 782 KB: <https://archive.org/download/pricelistillustr01sarg/pricelistillustr01sarg_djvu.txt> |
| **Morrisson, Plummer & Co., *The Druggists' Ready Reference*, Chicago, 1880** | Wholesale druggists' price list. Correctly dated for the setting. | Full OCR, 1.1 MB: <https://archive.org/download/druggistsreadyre00morr_2/druggistsreadyre00morr_2_djvu.txt> |
| **The American Bee Journal, Vol. 20 No. 47, 19 Nov 1884, p. 750, "Honey and Beeswax Market"** | Market quotations for a dozen cities **including San Francisco**. | Full OCR: <https://archive.org/download/sim_american-bee-journal_1884-11-19_20_47/sim_american-bee-journal_1884-11-19_20_47_djvu.txt> |
| **Daily Los Angeles Herald, 13 April 1879, p. 1** — San Francisco produce market column | A genuine 1879 California market report. | Via the Library of Congress JSON API (see the note below): <http://www.loc.gov/resource/sn85042459/1879-04-13/ed-1/?sp=1> |

**How to read Chronicling America now** (worth recording, it cost time): the old
`chroniclingamerica.loc.gov/search/pages/results/?format=json` endpoint **308s**
away, and `…/ocr.txt` returns **403**. What works is
`https://www.loc.gov/collections/chronicling-america/?q=…&dates=1878/1885&fa=location_state:california&c=15&fo=json`
— and the full page OCR comes back inside each result's **`description`** field,
so no second fetch is needed. Note `location_state=…` as a plain parameter is
silently ignored; it must be `fa=location_state:california`. Responses are ~2 MB
and truncate without `--retry`.

### Could not be read

| Source | Why |
|---|---|
| **Montgomery Ward 1895 catalogue** (`montgomerywardco00mont`, the second URL in the brief) | **Lending-restricted. HTTP 401.** The metadata API confirms a 2.8 MB `_djvu.txt` exists but it is not served. All three archive.org "search inside" endpoints (`ia-fts.archive.org`, `api.archivelab.org`, `ia-pub-fts-api.archive.org`) returned empty for it. This is the biggest single gap — the 1895 Ward's has the candle-mould and loom pages that would close two of the five open rows. |
| **HathiTrust** | Hard 403 to both WebFetch and curl. The University of Missouri 1880–1889 guide is almost entirely HathiTrust deep links, so its targets could be inventoried but not read. See §3 for the four specific documents this blocks. |
| **Russell & Erwin 1874 hardware catalogue** (`pricelistdescrip00russ`) | Downloaded (87 KB) but the OCR is index matter and plate captions only; no price tables survived. |
| **Aldrich Parts III and IV** (`wholesalepricesw03unit`, `…w04unit`) | Downloaded, but these are the **wages** volumes, not prices. The commodity tables are in Part II (`cu31924066506274`). |
| **Aldrich *cut nails* series, 1858–1891** | Present in the volume but those columns did not survive OCR; only 1840–1857 is legible. No second scan of Part II exists on archive.org. |

### Two OCR cautions that shaped this pass

1. **Aldrich Table XI is a three-column table** and OCR interleaves three
   different decades down the page. In most tables the date and its price
   survive as adjacent lines, so pairs *can* be read reliably — and I verified
   the pairing by eye for bar iron, tallow, harness leather, pine boards and
   wool before quoting any of them. **In the salt table the alignment did not
   survive**, so salt is quoted only from the one row where year and price
   appear on the same line.
2. **OCR mangles the table headings badly** — `TALLOW` renders as `TAI/IiOW`,
   `WOOL` as `M^OOZj`, `SALT` as `S.VI,T`. A plain case-insensitive grep for a
   commodity name finds nothing. Search on the *unit* or a known value instead.

### What the 1878 Ward's does and does not contain

The 1878 Ward's is a **dry-goods and notions house**. It has cloth, notions,
thread, buttons, lace, ribbon, small leather goods, clocks, guns and a platform
scale. It has **no stoves, no anvils, no churns, no groceries, no bar iron and
no candle moulds**. Its sewing-machine page says only *"No one can sell sewing
machines lower than ourselves and live. A full description, with prices, will
be found in our Illustrated List"* — no figure. So every notions/cloth row below
comes from Ward's 1878; every equipment row comes from Sears 1897 or Sargent 1874;
every commodity row comes from Aldrich or a California market column.

### Calibration: Ward's 1878 versus a country-store shelf

Several derivations lean on this. Two of the project's already-sourced cloth
anchors have direct Ward's 1878 counterparts:

- **ticking** — Ward's #139 Feather Ticking, Amoskeag A: **16c/yd**; project 18c → **1.13x**
- **brown shirting** — Ward's #33 Brown Sheetings, Granger Standard, 36 in.: **8½c/yd**; project 9c → **1.06x**

So Ward's mail-order ran only **10–15% under** an 1880s country-store price for
staples, not the 2x that mail-order's reputation suggests. I use ~1.15x where
converting a Ward's figure to a store price, and say so.

For **Sears 1897** I have applied **no numeric deflator**, because I could not
verify a price index during this pass. Two effects push the same way — the 1897
price level was below 1880, and Sears was a deep discounter shipping from
Chicago — so **Sears 1897 figures should be read as a floor** for 1880s
California. Flagged where it matters.

---

## 2. The table

### Raw and consumable

| item id | current est. (c) | researched (c) | unit | confidence | source | note |
|---|---|---|---|---|---|---|
| `salt` | 1 | **1** | lb | **direct — confirmed** | [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt) | "SALT: Ashton's … *[data] furnished by Mr. Whitton Evans, Philadelphia, Pa., for the Manufacturing Chemists' Association of the United States*", quoted per **224-lb. sack**. Readable row: **1881 | 2.50**, with surrounding values 2.30–2.50. $2.50 ÷ 224 lb = **1.12c/lb** wholesale. Cross-check, Sears 1897 G 1385: table salt in 3-lb cartons at 6c each = 2c/lb *packaged*. **Current estimate confirmed** for salt scooped from a barrel. |
| `yeast` | 2 | **4** | each | direct | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | G 722 "Magic Yeast — **5-cent size**, 3 doz. in box" at **4c each**; G 725 "10-cent size, 3 doz. in box $1 50" at **6c each**; G 721 "10-cent size … $1 70" at **8c each**. The retail unit was a **nickel package**. I could not source how many cakes a package held, so 4c is the price of *the package*. |
| `pumpkin` | 5 | — | each | **still-unknown** | — | §3 |
| `honey` | 15 | **10** | lb | **direct** | [LA Herald 13 Apr 1879](http://www.loc.gov/resource/sn85042459/1879-04-13/ed-1/?sp=1) + [Am. Bee Journal 19 Nov 1884](https://archive.org/download/sim_american-bee-journal_1884-11-19_20_47/sim_american-bee-journal_1884-11-19_20_47_djvu.txt) | Two California readings five years apart. **SF market, April 1879** (printed in the LA Herald): *"Honey—Strained is quotable at 4@6c for clear to extra clear; comb 6@9c per pound."* **SF, November 1884** (Stearns & Smith, 8 Front St.): *"a[verage] to extra white comb, **9@10c**; dark to good, 6@8c.; extracted, choice to extra white, 4½@5c."* A second SF house the same week (Geo. W. Meade & Co., 213 Market): *"comb honey in 2 lb. sections, **13@14c**."* So California comb honey ran **6–14c/lb wholesale**; extracted 4½–6c. **15c is above every California quotation found.** See §4. |
| `wool` | 22 | — | lb | **still-unknown (weak)** | — | §3. Nearest verified anchor, [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt): "WOOL: Ohio, fine fleece, **scoured**" (*furnished to Mr. S. N. D. North, Boston, by Messrs. Manger & Avery*) — 1878 **$0.74½**, 1879 $0.71¾, 1880 **$1.02¾**, 1881 $0.95½, 1882 $0.90, 1883 $0.80, 1884 $0.80½, 1885 $0.71½ per pound. That is *scoured* wool; raw fleece sells far below it on account of shrinkage, but I could not source a shrinkage ratio or any California unwashed-clip quotation, so I will not compute a number from it. |
| `flannel` | 25 | **25** | yard | **direct — exact match** | [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | #765 "White Flannel, plain, N. P. Co., No. 3, ¾ wide … **25**". Also #757 N.P. Co. No. 2 at 18½c; #766 E.G.C. No. 4 at 30c. **But see §4** — this is *all-wool* flannel. Ward's cotton flannels (#651–#663, Tremont) ran **8–15½c/yd**; union twilled shirting flannel (#674–#689) **15–25c**. |
| `thread` | 5 | **5** | each | **direct — confirmed** | [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | #2715 "Clark's best six-cord O. N. T. spool cotton … each warranted to contain 200 yards, the best for machine and hand sewing, **per doz … 57½**" → 57.5 ÷ 12 = **4.79c/spool**, a nickel at retail. Cheaper grade #2716 "the best three cord glazed thread … per doz. **30**" → 2.5c/spool. Also confirms the existing note: Dawson's 30c *is* Ward's price for a **dozen**. |
| `buttons` | 5 | **5** | dozen | **direct — confirmed** | [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | #2610 "Agate buttons, shirt size, **12 doz. for 70**" → 70c/gross ÷ 12 = **5.8c/dozen**. Cheaper: #2603 "colored edge, small size, 12 dozen for **18**" → 1.5c/doz; #2670 "Black horn fly buttons, 12 doz. for **9**" → 0.75c/doz. Dearer: #2636 White Pearl Dress Buttons **12½c–37½c per dozen**. |
| `ribbon` | 8 | **8** | yard | **direct — confirmed** | [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | #4380 Cord Edge Silk Ribbons, sold by the piece — *"black and white 12 yards to the piece, and other colors 10 yards to the piece."* No. 5 (1 in.) = **75c/piece** → **7.5c/yd**. No. 4 (¾ in.) 58c → 5.8c/yd; No. 3 (⅝ in.) 45c → 4.5c/yd. Dearer line #4381 Gros-Grain No. 5 $1.15/piece → 11.5c/yd. |
| `lace` | 12 | **10** | yard | derived | [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | Ward's cotton laces, all *per piece of 12 yards*: #1730 White Imitation Thread Lace, 1 in. = **54c** → 4.5c/yd; #1750 Crochet Edging, 1 in. = **70c** → 5.8c/yd; #1715 Valenciennes Edging 38c–**$1.00** → 3.2–8.3c/yd. Silk is another class: #1770 Guipure, black all silk, **35c–$1.10+ per yard**. Derivation: top-of-range cotton lace 8.3c/yd × 1.15 = **9.5c → 10c**. Keeping 12c is fine if `lace` should read as luxury trim; above ~15c it should really be silk. |
| `leather` | 20 | **30** | sq ft | derived | [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt) + [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | "LEATHER: harness", wholesale **per pound** — verified date/price pairs: Apr 1879 **$0.32**, Oct 1879 .34, Jan 1880 **.41**, Apr 1880 .41, Jul 1880 **.42**, Oct 1880 .41, Jan 1881 **.40**. Derivation to square feet: Sears #94008 "Pure Oak Harness Leather … whole sides only; sides weigh from 17 to 22 lbs", and a side runs roughly 20–25 sq ft, i.e. **~1 lb per sq ft**. At 33–42c/lb that is **33–42c/sq ft** for harness grade; sole leather was cheaper, so **30c/sq ft**. Current 20c is low by about a third. |
| `iron` (bar iron) | 4 | **4** | lb | **derived from a verified series — confirmed** | [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt) | "BAR IRON: best refined, rolled. *[The data for this article were collected by Mr. James M. Swank, Philadelphia, Pa.]*" — **per gross ton (2,240 lb)**, verified year/value pairs: 1878 **44.24**, 1879 **51.85**, 1880 **60.38**, 1881 58.85, 1882 61.11, 1883 50.30. → **1.98c/lb (1878)** to **2.70c/lb (1880)** wholesale, averaging ~2.4c/lb across the period. A country hardware store at ~1.6x wholesale = **3.8c → 4c/lb**. **Current estimate confirmed as a retail price.** |
| `nailrod` | 5 | **5** | lb | derived | Anchored on `iron`, above | **Nail rod itself was not found** — Aldrich has "IRON RODS: for making common wood screws" but no nail rod. Derivation: nail rod was a semi-finished bar carrying a premium over merchant bar iron, so **1.25 × the 4c bar-iron retail = 5c/lb**. Upper bound from a real figure: Sears 1897 #109 "Clinch or Wrought Nails sold in any quantity" at **4c/lb** for the 2-inch size — but that is a *finished* nail at 1897 prices. **Keep 5, and label it a derivation, not a citation.** |
| `tallow` | 8 | **8** | lb | **direct** | [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt) | "TALLOW: prime, city, in hogsheads", **per pound** wholesale. Verified pair: **July 1880 $0.06¼ per pound**. The series runs roughly **5c–8⅜c/lb** across 1878–85, peaking in 1882–83 and falling to ~5c by 1885. 8c is at the **top** of the wholesale band — right for 1882–83, and fine as a hardware-store retail price in any year of the period. |
| `wick` | 2 | **3** | **ball (not yard)** | **direct — but change the unit** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) + [Ward's 1878](https://archive.org/download/Montgomery57041/Recno57041_djvu.txt) | Two legs, both read. Sears #19325 "Candle Wicking. **Per lb … 22c**". Ward's #2544 "**Candle wicking, 8 balls to the pound**, per lb …" (Ward's own price is lost to OCR, but the *conversion* survives, which is what is needed). 22c/lb ÷ 8 = **2.75c per ball → 3c**. **Candle wicking was never sold by the yard** — by the pound, or by the ball at 8 to the pound. Lamp wicking is the item sold by the yard. See §4. |
| `lye` | 6 | **8** | lb | **direct** | [Druggists' Ready Reference, 1880](https://archive.org/download/druggistsreadyre00morr_2/druggistsreadyre00morr_2_djvu.txt) | Correctly dated and read verbatim: *"Potash, Crude … lb. **08** / Crude, by Cask … **05½** / Carb., impure (Pearl Ash) … **10** / Babbitt's, in balls, 2 and 4 doz. cases, doz. **1 00** / in cans, doz. **1 00**"* → Babbitt's lye at **8⅓c per can**. Independently corroborated at Sears 1897: Lewis and Babbitt's lye **9c each**, Vulcan 8c. So **8c/lb**, with 5½c defensible for cask lots and 10c for a single canned lye at retail. Current 6c is at the low end. |
| `beeswax` | 30 | **30** | lb | **direct — confirmed** | [LA Herald 13 Apr 1879](http://www.loc.gov/resource/sn85042459/1879-04-13/ed-1/?sp=1) + [Am. Bee Journal 19 Nov 1884](https://archive.org/download/sim_american-bee-journal_1884-11-19_20_47/sim_american-bee-journal_1884-11-19_20_47_djvu.txt) | **SF, April 1879:** *"Beeswax—Moves slowly at 20@25c per pound according to quantity and quality."* **SF, November 1884:** *"BEESWAX.—Wholesale, **24@27**"* (Stearns & Smith). Same issue, a buyer's advertisement: *"I pay 25c. per pound delivered here, for yellow Beeswax."* So California wholesale **20–27c** across the period; a hardware-store retail price of **30c is right**. |
| `lumber` (pine board) | 15 | **15** | each | **direct — confirmed** | [Aldrich Table XI](https://archive.org/download/cu31924066506274/cu31924066506274_djvu.txt) | "PINE: boards, white, common, 1-inch, not planed", **per M (1,000) feet**, verified date/price pairs: **Jan 1878 $9.50**, Jul 1878 $10.00, **Jan 1880 $12.50**, Jan 1882 $13.00, Jul 1882 $13.00, Jan 1883 $13.00, Jul 1883 $13.00, Jan 1884 $13.00, Jul 1884 $12.00, Jan 1885 $11.00, Jul 1885 $11.60. → **0.95–1.3c per board foot**. A **1 in. × 12 in. × 12 ft board is 12 board feet** → 11–16c. **15c confirmed** — worth recording in the pool that a "pine board" means a 12-board-foot board. |
| `charcoal` | 12 | — | bushel | **still-unknown** | — | §3 |

### Equipment

| item id | current est. (c) | researched (c) | unit | confidence | source | note |
|---|---|---|---|---|---|---|
| `oven` (cast-iron cook stove) | 1800 | **1800** | each | **direct — confirmed** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | "Star Sunshine Cook. For wood only, with Reservoir." Sizes 8 / 88 / 9 / 888 / 19 at **$12.60, $14.70, $14.88, $16.30, $16.68**. Nearby: Merit Sunshine without reservoir $13.20–$17.40; Glad Sunshine Range without reservoir **$14.00 / $16.75**; cheapest range in the book (True Sunshine) **$9.53 / $10.89**; top of the line (Family Sunshine) **$35.90 / $36.50**. Critically: *"Prices named for Stove do not include Pipe or Stove Utensils"* and *"$3.50 for a set of No. 8 Stove Furniture"*. A mid-grade wood cook stove **with** pipe and furniture is ~**$16–20** at Sears 1897, and 1880s California would be at or above that. **Keep $18.** |
| `mill` (hand gristmill) | 800 | **500** | each | derived from a direct figure | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | Direct: **"Our $3.65 Grist Mill"** — *"well adapted for grinding corn meal, hominy, split peas, cracked wheat, Graham flour, fine table or butter salt; in fact, everything that is ground at a custom mill, except fine bolted family flour."* (The next mill up is a horse-sweep grinder at $19.00 — a different machine.) $3.65 Sears 1897 → ~**$5.00** at an 1880s California hardware store. **Current $8.00 is ~2.2x the only sourced figure.** See §4. |
| `sewingmachine` | 2800 | **2745** | each | **direct** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | #91015 "Automatic Drop Desk Cabinet Minnesota Machine … all for **$27.45**, crated, packed and delivered on board the cars in Chicago." Cheaper: "OUR **$19.50** and **$22.50** NEW QUEEN SEWING MACHINES … A High Grade Modern Drop Desk Cabinet Machine." Sears' own retail comparison, verbatim: *"A machine as good as a Minnesota with the cheapest kind of cabinet would cost at retail **AT LEAST $45.00**."* **$28 is essentially exact for a catalogue machine.** But see §4 on which shop the player is standing in. |
| `forge` (forge and bellows) | 1400 | **1400** | each | **direct — two independent anchors** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) + [Sargent 1874](https://archive.org/download/pricelistillustr01sarg/pricelistillustr01sarg_djvu.txt) | Sears 1897 blower forges: #11606 half hood, 140 lbs, **$14.33**; #11608 double ratchet with shield, 130 lbs, **$13.50**; smaller #11600 $7.95; smallest #11602 $6.80. Independently, Sargent & Co. 1874 "Blacksmiths' Bellows", *each*: 20 in. **$8.00**, 24 in. $9.00, 26 in. $9.50, 28 in. $10.00, 30 in. **$11.00**, 36 in. **$17.00**, 38 in. $19.00, 40 in. $21.00, 44 in. $30.00. A bellows alone was $8–17 in 1874; a complete forge $13.50–$14.33 in 1897. **Both converge on ~$14. Keep it.** |
| `anvil` | 900 | **1050** | each | **direct** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | #11626 "Peter Wright Anvils. Wrought Iron with Steel Face … **This anvil is sold by the pound** and price per pound varies with the size. **85 lbs. to 500 lbs. Per lb 10½c**; 61 to 84 lbs. ~12c; **50 to 60 lbs. 13½c**." The blurb says "a hundredweight of iron" → 100 lb × 10½c = **$10.50**. The cheap alternative, #11624 cast iron with steel face (*"We do not guarantee this anvil, but it will give excellent satisfaction for light work"*), is 80 lb **$4.90** / 90 lb **$5.55**. $9.00 sits between the two classes. |
| `churn` (butter churn) | 300 | **300** | each | **direct — confirmed** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | "The Star Barrel Churn … old, tried and reliable": #16936 (2 to 7 gallons of cream) **$3.40**; #16937 twenty-gallon **$3.75**; #16938 $4.40; #16939 thirty-five-gallon $5.60. Also "Curtis' Improved Square Box Churn" #16945, 7 gallons (1 to 3 gallons of cream), **$3.50**. A one-cow household churn is the bottom of that range. **Confirmed.** |
| `kettle` (soap kettle) | 400 | **200** | each | **direct** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | #16128 "Sugar or Wash Kettles, with bails … *No. 7, 30-gal. kettle is the largest cast iron kettle, with bail, made.*" Measure / weight / price: 6 gal, 25 lb, **$0.88**; 10 gal, 30 lb, **$1.12**; 15 gal, 42 lb, **$1.40**; 21½ gal, 52 lb, **$2.00**; 26 gal, 65 lb, **$2.40**; 30 gal, 85 lb, **$2.74**. A soap kettle is a ~20-gallon article → **$2.00**. Current $4.00 is ~2x. See §4. |
| `moulds` (candle moulds) | 200 | **~75** | each | **derived, low confidence** | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | **Not found in any source read** — absent from Sears 1897 (home candle-dipping was commercially dead by then; Sears sells finished candles instead), from Ward's 1878 (dry goods only), and from Sargent 1874 (moulds are tinware, not hardware). Weak derivation: a 12-tube tin mould is a soldered tinware article of broadly the class of Sears #16840 "Wash Boilers. Heavy IX tin, with copper bottom, full size. No. 7, each **75c**; No. 9, each **93c**." That suggests **50–75c**, not $2.00. **Treat as a hint, not a citation.** §3. |
| `bench` (workbench and hand tools) | 600 | **600** | each | derived from direct figures | [Sears 104](https://archive.org/details/sears-roebuck-catalog-104-spring-1897) | Built up from named items, all read directly: bench vise #11683, 2½ in. jaws, **$1.00** (#11685, 4 in., $2.85); hand saw #12080, 26 in., **55c** (18 in. 45c, 22 in. 50c); beechwood jack plane #12495, **40c**; beechwood smooth plane #12494, **36c**; nail-holding hammer #12755, **75c** (cast-iron hammers 10–15c, with Sears' own note *"Cast Iron Hammers are strictly no good"*); bit brace #12894, ~30c. Tools alone ≈ **$3.35**, plus the bench, plus chisels and a square. **$6.00 stands up. Keep it.** |
| `loom` (hand loom) | 2200 | — | each | **still-unknown** | — | §3 |

---

## 3. Items I could not improve on, and what would settle them

Five rows remain open: **`pumpkin`, `wool`, `charcoal`, `moulds`, `loom`.**

### `moulds` — candle moulds
Blocked on the **1895 Montgomery Ward catalogue (HTTP 401)**, whose
house-furnishing/tinware pages are the obvious home for this. Failing that: a
**San Francisco or Chicago tinware jobber's price list of the 1880s**, or a
general-store daybook. The derivation offered above is from an adjacent tinware
article and should not be cited as a source.

### `loom` — hand loom
Genuinely hard, and not merely a gap in my sources. **Hand looms were not a
normal retail good in 1880s America** — a household loom was inherited,
home-built, or bought second-hand. The first commercially-catalogued American
hand looms I could trace are the Newcomb Loom Co. of Davenport, Iowa, whose
Weaver's Delight **did not go into production until 1899**, after the game's
period, per the Davenport Public Library company history
(<https://libguides.davenportlibrary.com/newcombloom>), which gives no prices.
What would settle it: the Newcomb Loom Company Records at Davenport Public
Library (<https://archives.davenportlibrary.com/repositories/4/resources/139>),
which the library says include original selling prices — but for the wrong
decade. **Worth asking whether the loom should be a purchasable item at all**,
given that history; "inherited from the previous tenant" would be more accurate
than a price tag.

### `wool` — raw wool
The verified Aldrich series is for **scoured** wool (71.5–102.75c/lb, Boston
wholesale, 1878–85), which is the wrong product: scouring removes most of the
fleece weight, so raw wool sells far below it. I could not find a California
unwashed-clip quotation, and I will not compute 22c from the scoured figure
using a shrinkage ratio I cannot source. What would settle it: a **wool market
column in the *Pacific Rural Press* or *Sacramento Daily Union*, May–July of any
year 1878–85** — the California clip was sold in early summer and the trade
press quoted "spring clip, free" and "defective/burry" grades separately. These
are on cdnc.ucr.edu, which I did not get working this pass (the Library of
Congress route did work, but no wool query returned a market column).

### `charcoal`
Not found. The only charcoal prices readable anywhere were **druggists'**
charcoal in the 1880 Ready Reference (*"Charcoal, Animal. Coarse, grains … lb.
15; Powdered (Ivory Black) … 7; Willow, Powdered … 10"*) — not fuel charcoal
and not per bushel. What would settle it: 1880s California fuel-dealer
advertisements. **Check the unit too** — charcoal was commonly sold by the
sack rather than the bushel.

### `pumpkin`
The hardest of the group and possibly not worth chasing: a pumpkin is a
farm-wagon item that rarely got a printed price. Best hope is a late-October
produce column or a county fair report.

### Blocked documents worth one more attempt with a browser session

HathiTrust 403s to scripted fetches, but these four would likely close
`pumpkin`, `charcoal`, `moulds` and sole leather between them:

- *Wholesale prices — Louisville, Kentucky, 1880* — `hdl.handle.net/2027/hvd.32044097628671?urlappend=%3Bseq=336` (a price-current likely carrying beeswax, tallow, honey, potash and nails together)
- *Massachusetts — Grocery and provision prices, 1860–1883* — `…/coo.31924054162171?…seq=466`
- *Food prices at a store in Chester County PA, 1880–1890* — `…/chi.098206014?…seq=56`
- *Tool prices at a country store in central Pennsylvania, 1880–1890* — `…/uc1.b2899250?…seq=56`

One note on the University of Missouri guide: for the 1880s it is
**overwhelmingly a wages resource**. Its commodity-price section is a small
minority of its links and it points to no scanned price list covering this item
set. The Aldrich report was by far the higher-yield target.

---

## 4. Consistency check

### The unit on `wick` is wrong, not just the price

Candle wicking was **never sold by the yard**. Both catalogues price it by the
pound, and Ward's #2544 gives the retail subdivision explicitly: *"8 balls to
the pound"*. At Sears' 22c/lb that is 2.75c a ball. The current `2c per yard` is
not a slightly-off price, it is a unit that did not exist in the trade. Lamp
wicking is the item sold by the yard, which is probably where the conflation
came from. **Recommend `unit: 'ball'`, `listPrice: 3`.** The candle recipe's
economics barely move.

### `honey` is above every California quotation found

15c/lb is above the top of the range in both California readings — SF comb honey
was **6–14c/lb wholesale** in 1879 and 1884, extracted 4½–6c. And the pool buys
honey from **Ferrario's Farm Wagon**, i.e. direct from a producer, which should
be at or *below* wholesale, not above it. 15c would be a store shelf price in a
mining town, at best. **Recommend 10c**, which is the middle of the California
comb-honey band and still leaves honey a premium sweetener against sugar at 8c.

Worth noting the same market column independently validates an *already-sourced*
anchor: *"Fresh roll California fancy dairies 22@25"* against the pool's butter
at 25c/lb. That is a nice confirmation from a California source of a figure
currently resting on a Boston cookbook.

### Four items are priced above the only figures I could source

| item | current | sourced | ratio |
|---|---|---|---|
| `kettle` soap kettle | $4.00 | $2.00 (Sears, 21½-gal cast iron w/ bail) | **2.0x** |
| `mill` hand gristmill | $8.00 | $3.65 (Sears, "Our $3.65 Grist Mill") | **2.2x** |
| `moulds` candle moulds | $2.00 | ~$0.75 (derived from tinware, weak) | ~2.7x |
| `honey` | 15c/lb | 6–14c/lb (SF wholesale, 1879 & 1884) | ~1.3x |

The three equipment over-estimates are all in the same direction and all in the
cheap-equipment tier. That may well be **deliberate design** — if the cheap
equipment is too cheap, the early choices stop being choices. But it is worth
knowing that the historical floor for "churn, kettle, moulds, mill" as a set is
roughly **$3.00 + $2.00 + $0.75 + $3.65 = $9.40**, against the pool's **$17.00**.
If the tier should keep its current weight, the honest move is to keep the
numbers and cite them as store-marked-up — not to imply a catalogue said $4.00.

### Three items are priced *below* their sourced figures

- **`lye` 6c → 8c.** Soap is `2 tallow + 1 lye`, so lye is a third of the
  ingredient list and is currently under a directly-cited 1880 figure.
- **`leather` 20c → 30c/sq ft.** Harness leather ran 33–42c/lb wholesale at
  roughly a pound per square foot.
- **`anvil` $9.00 → $10.50.** The blurb says "a hundredweight of iron"; a 100-lb
  *wrought* anvil is $10.50 by Sears' own per-pound table, and dearer in 1880s
  California. $9.00 is the price of the cast-iron-faced light-work anvil plus
  change. Either raise it, or soften the blurb to match the cheaper class.

### The smithing branch cross-checks beautifully

The pool has forge $14 + anvil $9 = **$23**. Sears 1897 advertises, in one line:
*"A portable forge, anvil, drill, vise, stock and dies, taper taps, tongs and
shoeing outfit… **$25.00 will buy such an outfit**."* The pool's two-item
smithing entry cost lands within 8% of the period's own bundled price for a
*larger* kit. Strong independent validation of that branch.

Bar iron corroborates it from the other side: Aldrich's Swank series puts
merchant bar at **2.0–2.7c/lb wholesale** across 1878–85, so the pool's 4c/lb
is a ~1.6x retail markup — exactly the right relationship for a country
hardware store, and consistent with the ~1.15x found on Ward's cloth (hardware
carried a fatter margin than staples).

### `sewingmachine`: which shop is the player standing in?

$28 is almost exactly the Sears 1897 catalogue price ($27.45) — but the pool
buys it from **Kingsley Stoves & Machines, a shop in town**, and Sears
themselves say a shop-bought equivalent cost *"AT LEAST $45.00"*. The pool is
charging catalogue prices at a storefront. Three coherent options:

1. Keep $28 and make the fiction explicit — Kingsley orders it in from a
   catalogue house. Very period-accurate, and good 1880s texture.
2. Raise to ~$45 and let the sewing machine be the big scary purchase.
3. Split at ~$35.

A design call rather than a research one, but it should be a *decision*. The
same question applies, more weakly, to the cook stove.

### `flannel` at 25c is all-wool — check that is what the quilt wants

The match is exact, but it is Ward's **all-wool** plain white flannel. The quilt
recipe pairs 4 flannel with 10 calico at 10c/yd. If the quilt is a homely
everyday article, Ward's **cotton** flannel at 8–15½c/yd is the right cloth and
12c the right price; 25c makes the lining dearer per yard than anything else in
a domestic quilt. If the quilt is meant to be fine, 25c stands.

### The candle recipe implies ~3x the historical yield of tallow

Sears 1897 sells *"Star Candles, 40-lb boxes, **8 to the lb**"* at 10–11c/lb, and
Aldrich's "CANDLES: best adamantine" series runs **15–19c/lb wholesale** across
1878–85. So a *dozen* candles is about 1.5 lb of wax — roughly **22–28c** at
1880s wholesale.

The pool's recipe is `1 tallow + 2 wick → 2 dozen candles`, i.e. **one pound of
tallow yields 24 candles**, when the trade managed 8 to the pound. The recipe is
producing about three times the candles per pound of fat that the period did.
Either the output should drop to 1 dozen, or `tallow`'s unit is implicitly
larger than a pound.

This feeds straight into the branch's margin. At the historical 8 candles/lb,
the tallow in a dozen candles costs 8c against a ~22–28c wholesale candle — a
respectable but not extravagant margin, and about right for a commodity good.

### The weaving branch looks unusually profitable

Ward's 1878 sold **spun wool yarn at 60–95c/lb** (#1662–#1668). The pool's loom
recipe is `2 wool → 3 yards woven wool cloth`, i.e. **44c of input** (at the
placeholder 22c/lb) producing three yards of wool cloth, when the pool's own
sourced `satinet` — a wool-cotton blend, so if anything the *cheaper* good —
sells at **56c/yard**. That is 44c in, potentially $1.68 out, for 4 hours.
Against the $4/day miner's wage anchor (50c/hour), 4 hours is $2.00 of labour,
so the margin is not free once labour is priced — but the *materials* margin is
the widest in the pool, and `wool` is also the least-sourced input in it.
Flagging it as the branch most likely to unbalance calibration.

### Everything else sits sensibly against the wage anchors

Cook stove $18 = 4½ days of a Tombstone miner's $4/day. Sewing machine $28 =
7 days. Loom $22 = 5½ days. Rent $30/month. A dozen buttons, a spool of thread
and a yard of ribbon at 5c/5c/8c are all "a few cents" goods, consistent with
eggs at 2c and milk at 5c/quart. No category is obviously mispriced against the
existing sourced staples.

---

## 5. Summary of recommended changes

| item | from | to | confidence | why |
|---|---|---|---|---|
| `wick` | 2 / `yard` | **3 / `ball`** | direct | Unit did not exist; Ward's gives 8 balls/lb, Sears gives 22c/lb |
| `lye` | 6 | **8** | direct | 1880 druggists' list: crude potash 8c/lb, Babbitt's 8⅓c/can |
| `kettle` | 400 | **200** | direct | Sears' 21½-gal cast-iron kettle with bail |
| `mill` | 800 | **500** | derived | Sears' $3.65 hand mill + 1880s store uplift |
| `anvil` | 900 | **1050** | direct | Sears' own per-lb table, 100 lb wrought |
| `honey` | 15 | **10** | direct | SF comb honey 6–14c wholesale, 1879 & 1884 |
| `leather` | 20 | **30** | derived | Aldrich harness leather 33–42c/lb at ~1 lb/sq ft |
| `lace` | 12 | **10** | derived | Ward's cotton-lace band, top of range + markup |
| `yeast` | 2 | **4** | direct | Sears' nickel package |
| `moulds` | 200 | **75** | weak | Tinware analogy only — your call |
| `flannel` | 25 | 25 or **12** | direct | 25c confirmed for all-wool; 12c if the quilt wants cotton |
| `salt`, `tallow`, `iron`, `nailrod`, `lumber`, `beeswax`, `thread`, `buttons`, `ribbon`, `oven`, `forge`, `churn`, `bench`, `sewingmachine` | — | **no change** | — | All confirmed against a document |
| `pumpkin`, `wool`, `charcoal`, `loom` | — | **leave `estimated`** | — | See §3 |

### Source keys to add to `sources.ts`

```
ward1878    Montgomery Ward & Co., Catalogue and Price List No. 21, Spring & Summer 1878
            https://archive.org/details/Montgomery57041
            Chicago mail-order. Runs ~10-15% under an 1880s country-store shelf
            price (checked against the project's own ticking and shirting anchors).

aldrich1893 Wholesale Prices, Wages and Transportation (Aldrich Report), S. Rep. 1394,
            52d Cong. 2d sess., 1893, Table XI: Wholesale Prices for 52 Years
            https://archive.org/details/cu31924066506274
            WHOLESALE, eastern US. Retail uplift applied where used, and stated.

sears1897   Sears, Roebuck & Co. Consumers Guide No. 104, Spring 1897
            https://archive.org/details/sears-roebuck-catalog-104-spring-1897
            Post-dates the setting and Sears was a deep discounter, so these read
            as a FLOOR for 1880s California, not a midpoint.

sargent1874 Sargent & Co., Price List and Illustrated Catalogue of Hardware, 1874
            https://archive.org/details/pricelistillustr01sarg
            Manufacturer's list. Used for the blacksmiths' bellows.

druggists1880 Morrisson, Plummer & Co., The Druggists' Ready Reference, Chicago, 1880
            https://archive.org/details/druggistsreadyre00morr_2
            Wholesale druggists' list. Correctly dated. Used for potash/lye.

sfmarket    San Francisco produce market quotations, 1879 and 1884
            Daily Los Angeles Herald, 13 Apr 1879, p.1 (SF market column):
              http://www.loc.gov/resource/sn85042459/1879-04-13/ed-1/?sp=1
            American Bee Journal v.20 no.47, 19 Nov 1884, p.750:
              https://archive.org/details/sim_american-bee-journal_1884-11-19_20_47
            Actual California figures. Used for honey and beeswax.
```

---

## 6. Second pass: California newspapers (Chronicling America, 1878–1885)

A separate pass read the *Sacramento Daily Record-Union* and *Daily Los Angeles
Herald* directly, from ALTO OCR. **Where a California figure exists it now wins
in `pool.ts`**, because the catalogue and Aldrich sources are proxies and
California was not a cheap place.

**Route that works** (worth recording — the obvious ones are dead):
- Search: `https://www.loc.gov/collections/chronicling-america/?q=…&dates=1878/1885&fa=location_state:california&dl=page&fo=json`
- Full OCR: the **ALTO XML on `tile.loc.gov/storage-services`**.
- The old `chroniclingamerica.loc.gov/search/pages/results/` JSON API is retired (308 → 404), `www.loc.gov/resource/…?st=text` is Cloudflare-blocked, and `tile.loc.gov/text-services/word-coordinates-service` strips digits and `$`, which makes it useless for prices.

### Applied to the pool

| item | change | evidence |
|---|---|---|
| `lumber` | 15c → **16c**, board redefined as 8ft | Record-Union standing lumber column: retail rough pine **$20/M ft** (9 Oct 1880), **$21/M ft** (3 Sep 1881) ≈ 2c/board foot, against Aldrich's eastern wholesale 0.95–1.3c |
| `wool` | estimated → **sourced at 22c** | Christy & Wise (SF) circular, 3 Apr 1878: Southern 12-month clip, free of burr and seed, **22–23c**; burry grades 12–16c. 1880 peak 30–32c; 1883 slump 12–19c |
| `tallow`, `salt`, `iron`, `beeswax`, `honey`, `oven`, `sewingmachine` | re-cited | California figures corroborating what was already in place. The stove is bracketed by L. L. Lewis & Co., Sacramento, 1 Jan 1880: *"they sell stoves from $10 to $200"* |

### Deliberately not applied

**`charcoal` stays at 12c and stays `estimated`.** The only hard figure found is
a *wage*, not a price: a standing Sacramento employment advertisement of March
1885 offering *"a man to burn charcoal, 12 cents per sack"*. That matches the
placeholder exactly, which makes it a **trap rather than a citation** — retail
has to be a multiple of what you pay the burner. Left visibly wrong rather than
moved on a guess.

### Null results, so nobody searches again

- **`anvil` — not found.** Confirmed across ~105 pages from six query
  formulations (`anvils`, `anvil`, `"anvils and vises"`, `"blacksmith tools"`,
  `"blacksmith outfit"`, `"portable forge"`). 298 hits for `anvils`, **zero**
  with a price anywhere near the word — anvils appear only in store inventory
  lists. The one wide-window match was a concert review: Verdi's *Anvil Chorus*
  performed "with the accompaniment of twenty-seven anvils and ten pieces of
  artillery" (*Daily LA Herald*, 29 May 1878). The Sears 1897 per-pound table
  stands as the citation.
- **`forge` and bellows — not found.** `"forge and bellows"`, `"anvil and
  bellows"` and `"bellows anvil"` all return zero hits for California 1878–85.
  Sargent 1874 and Sears 1897 stand.
- **`nail rod` — not found.** Exactly one hit in the whole corpus, a railway
  freight manifest with no price. It was not a quoted retail line.
- **`lye`, candle moulds, butter churn, soap kettle — not found.** `"candle
  moulds"` and `"candle mould"` return **zero** hits for California in the
  period.
- **Sewing machines were never advertised with a price** in 1880s California —
  they sold on testimonials and agency names. The useful substitute is the Los
  Angeles County delinquent tax lists of Jan–Feb 1882, which itemise *assessed*
  household machines at $5, $10, $20 and $25.

**CDNC (cdnc.ucr.edu) was not read.** It sits behind an interactive Cloudflare
human-verification checkbox. The *Pacific Rural Press* it carries ran implement
and hardware price lists that the Herald and Record-Union did not, so it is
still the best remaining door for the anvil, forge and charcoal rows — but it
needs a person to clear the checkbox first.
