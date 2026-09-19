import type { BookDef, ItemDef, RecipeDef, SupplierDef } from '../sim/types'
import type { SourceKey } from './sources'

/**
 * The curated item pool for 1880s California.
 *
 * One pool, researched once; each game subsamples it (see worldgen). This is
 * deliberate rather than generating a tech tree at runtime, which would break
 * calibration, price consistency and pre-generated artwork (design.md 6.1).
 *
 * All prices are in cents. Wage anchors for a sense of scale: a Tombstone gold
 * miner earned $4 a day in 1884, a ranch hand $30 a month, a schoolteacher
 * about the same. The shop's rent is $30 a month.
 */

export interface PricedItem extends ItemDef {
  source: SourceKey
  /** The figure this price was derived from, for auditability. */
  derivation?: string
}

const SUPPLIERS: SupplierDef[] = [
  { id: 'grocer', name: "Halloran's Groceries & Provisions", travelHours: 0.5, blurb: 'Flour, sugar, coffee and whatever the wagon brought up this week.' },
  { id: 'drygoods', name: 'Weill & Co. Dry Goods', travelHours: 0.5, blurb: 'Bolts of cloth stacked to the ceiling, and a counter worn smooth.' },
  { id: 'hardware', name: 'Pascoe Hardware & Tinware', travelHours: 0.75, blurb: 'Iron, nails, tallow and things that clang when you walk past.' },
  { id: 'farm', name: "Ferrario's Farm Wagon", travelHours: 1, blurb: 'Comes in Tuesdays and Fridays with milk, eggs and whatever is ripe.' },
  { id: 'appliance', name: 'Kingsley Stoves & Machines', travelHours: 1, blurb: 'Cast iron, treadles and a great deal of confident talk about payback.' },
]

// --- raw materials ---------------------------------------------------------

const raw = (
  id: string,
  name: string,
  unit: string,
  listPrice: number,
  supplier: string,
  tags: string[],
  source: SourceKey,
  derivation?: string,
  shelfLifeDays?: number,
  plural?: string,
): PricedItem => {
  const item: PricedItem = { id, name, kind: 'raw', unit, listPrice, supplier, tags, source }
  if (derivation) item.derivation = derivation
  if (shelfLifeDays !== undefined) item.shelfLifeDays = shelfLifeDays
  if (plural) item.plural = plural
  return item
}

export const RAW_ITEMS: PricedItem[] = [
  // grocer
  raw('wheat', 'wheat', 'lb', 2, 'grocer', ['grain'], 'oldWest', 'Wheat below flour; flour barrel $4.00/196lb = 2c/lb in 1878, wheat a shade under.'),
  raw('flour', 'flour', 'lb', 3, 'grocer', ['grain', 'baking'], 'lincoln1884', '1 cup = 1c (1884); a cup of flour is about 0.28 lb, so ~3.6c/lb. Rounded down for a country store.'),
  raw('cornmeal', 'cornmeal', 'lb', 2, 'grocer', ['grain', 'baking'], 'oldWest', '2c/lb, 1878 column.'),
  raw('sugar', 'sugar', 'lb', 8, 'grocer', ['baking'], 'oldWest', '7.5c/lb, 1878.'),
  raw('salt', 'salt', 'lb', 1, 'grocer', ['baking'], 'chroniclingCA', "California direct: Sacramento Record-Union, 9 Oct 1880, \"California, $6 50 for coarse\" per TON = about a third of a cent per lb wholesale; retail in small lots is several times that. Corroborated by Aldrich (Ashton's, 224-lb sack, 1881 $2.50 = 1.1c/lb) and Sears 1897 3-lb cartons at 2c/lb packaged. 1c is right for salt scooped from a barrel."),
  raw('lard', 'lard', 'lb', 7, 'grocer', ['baking'], 'oldWest', '7c/lb, 1878.', 90),
  raw('rice', 'rice', 'lb', 6, 'grocer', ['staple'], 'oldWest', '6c/lb, 1878.'),
  raw('beans', 'dried beans', 'lb', 5, 'grocer', ['staple'], 'oldWest', '8c/quart, 1878; a quart of dried beans is about 1.6 lb.'),
  raw('coffee', 'coffee', 'lb', 26, 'grocer', ['staple'], 'oldWest', '26c/lb roasted, 1878.'),
  raw('tea', 'tea', 'lb', 60, 'grocer', ['staple'], 'oldWest', '60c/lb oolong, 1878.'),
  raw('molasses', 'molasses', 'quart', 7, 'grocer', ['baking'], 'oldWest', '25c/gallon, 1878.'),
  raw('yeast', 'yeast cake', 'each', 4, 'grocer', ['baking'], 'sears1897', "G 722 Magic Yeast, 5-cent size, 3 doz in box, 4c each. The retail unit was a nickel package.", 21, 'yeast cakes'),
  raw('cinnamon', 'cinnamon', 'oz', 4, 'grocer', ['baking', 'spice'], 'lincoln1884', 'Cloves/cassia 15c per quarter pound = ~3.75c/oz.'),
  raw('raisins', 'raisins', 'lb', 18, 'grocer', ['baking'], 'lincoln1884', '18c/lb, 1884.'),
  raw('currants', 'dried currants', 'lb', 10, 'grocer', ['baking'], 'lincoln1884', '10c/lb, 1884.'),

  // farm wagon
  raw('apple', 'apple', 'each', 2, 'farm', ['fruit', 'baking'], 'lincoln1884', 'A peck of apples 50c (1884); a peck holds roughly 30 apples.', 25, 'apples'),
  raw('egg', 'egg', 'each', 2, 'farm', ['baking'], 'lincoln1884', '3c each in Boston, 1884; a shade less from a farm wagon.', 20, 'eggs'),
  raw('butter', 'butter', 'lb', 25, 'farm', ['baking', 'dairy'], 'lincoln1884', '1 cup 20c (1884); a cup of butter is about half a pound.', 18),
  raw('milk', 'milk', 'quart', 5, 'farm', ['dairy'], 'lincoln1884', 'Cup 2c = 8c/quart retail; less direct from the wagon.', 3),
  raw('potato', 'potato', 'lb', 2, 'farm', ['vegetable'], 'lincoln1884', 'A peck 25c (1884); a peck of potatoes is about 15 lb.', 60, 'potatoes'),
  raw('pumpkin', 'pumpkin', 'each', 5, 'farm', ['vegetable', 'baking'], 'estimated', 'Not found in any period source read. Garden produce rarely appears in catalogues or wholesale tables.', 45, 'pumpkins'),
  raw('honey', 'honey', 'lb', 10, 'farm', ['baking'], 'sfmarket', 'SF, Nov 1884: comb honey "a to extra white, 9@10c; dark to good, 6@8c". LA, Dec 1881 retail: "Extracted 8@10 / Comb 16@17". LA, Dec 1879: "Clear extracted 10@11; comb, 15@17". Honey swung hard - 3-4.5c in the 1879 glut, 8-11c extracted in normal years - so 10c is a fair mid-market extracted price.'),
  raw('wool', 'raw wool', 'lb', 22, 'farm', ['cloth'], 'chroniclingCA', "California clip, quoted direct. Christy & Wise (SF) circular of 3 Apr 1878, printed in the Daily LA Herald: Southern 12-month clip, strictly choice, free of burr and seed, 22-23c; burry and short grades 12-16c. Sacramento Record-Union, Apr 1880: 27-30c burry, 30-32c free southern (the peak year). Boston circular quoting California, Jul 1883: Southern spring clip 22-24c, low grade 12-19c (the slump). 22c is a mid-period figure for a decent local clip."),

  // dry goods
  raw('calico', 'calico', 'yard', 10, 'drygoods', ['cloth'], 'dawson1881', 'Print fabric 9.5c/yard, 1881.'),
  raw('shirting', 'brown shirting', 'yard', 9, 'drygoods', ['cloth'], 'oldWest', '8-9c/yard, 1860-1882.'),
  raw('ticking', 'ticking', 'yard', 18, 'drygoods', ['cloth'], 'oldWest', '17-18c/yard, 1860-1882.'),
  raw('satinet', 'satinet', 'yard', 56, 'drygoods', ['cloth', 'fine'], 'oldWest', '54-59c/yard, 1860-1882. The good wool cloth.'),
  raw('flannel', 'flannel', 'yard', 25, 'drygoods', ['cloth'], 'ward1878', "#765 White Flannel, plain, N.P. Co. No. 3, 3/4 wide: 25c. This is ALL-WOOL flannel; Ward's cotton flannels ran 8-15.5c/yd."),
  raw('thread', 'spool of thread', 'each', 5, 'drygoods', ['notions'], 'ward1878', "#2715 Clark's best six-cord O.N.T. spool cotton, 200 yards, per doz 57.5c = 4.8c/spool. Confirms that Dawson's 1881 figure of 30c was for a dozen.", undefined, 'spools of thread'),
  raw('buttons', 'buttons', 'dozen', 5, 'drygoods', ['notions'], 'ward1878', '#2610 Agate buttons, shirt size, 12 doz for 70c = 5.8c/dozen.'),
  raw('ribbon', 'ribbon', 'yard', 8, 'drygoods', ['notions'], 'ward1878', '#4380 Cord Edge Silk Ribbon No. 5 (1 in.), 75c per 10-yard piece = 7.5c/yd.'),
  raw('lace', 'lace', 'yard', 10, 'drygoods', ['notions', 'fine'], 'ward1878', "Cotton laces sold per 12-yard piece: #1750 Crochet Edging 70c = 5.8c/yd; #1715 Valenciennes up to $1.00 = 8.3c/yd. Top of the cotton range plus a store markup. Above ~15c it would have to be silk."),
  raw('leather', 'leather', 'sq ft', 30, 'drygoods', ['leather'], 'aldrich1893', 'Harness leather wholesale per pound, date-checked: Apr 1879 32c, Jan 1880 41c, Jul 1880 42c, Jan 1881 40c. A harness side weighs 17-22 lb over roughly 20-25 sq ft, so about 1 lb/sq ft. Sole leather ran cheaper, hence 30c rather than the 33-42c harness figure.'),

  // hardware
  raw('iron', 'bar iron', 'lb', 4, 'hardware', ['metal'], 'chroniclingCA', 'California direct: the Sacramento Record-Union Metals column quoted bar iron as a 3-to-4c range through 1880-81 (the fraction glyphs are lost to OCR but the integer part is consistently 3). Corroborated by Aldrich: best refined rolled, per gross ton, 1878 $44.24 / 1880 $60.38 / 1883 $50.30 = 2.0-2.7c/lb wholesale eastern. 4c is a country hardware store retail price, if anything slightly low.'),
  raw('nailrod', 'nail rod', 'lb', 5, 'hardware', ['metal'], 'aldrich1893', 'DERIVATION, not a citation: nail rod itself was not found. It was a semi-finished bar carrying a premium over merchant bar iron, so 1.25x the sourced 4c bar-iron retail.'),
  raw('tallow', 'tallow', 'lb', 8, 'hardware', ['tallow'], 'chroniclingCA', 'California direct: LA retail meat market, 9 Dec 1881, \"Tallow - per lb raw 7c / rendered 10c\". Sacramento wholesale ran 5.5-7.5c across 1883-85. Corroborated by Aldrich (prime city, in hogsheads) at 5-8.4c wholesale across 1878-85. 8c is right for a hardware-store shelf between raw and rendered.'),
  raw('wick', 'candle wicking', 'ball', 3, 'hardware', ['tallow'], 'ward1878', "Sears #19325 candle wicking 22c/lb; Ward's #2544 gives the conversion, 8 balls to the pound. 22c / 8 = 2.75c per ball. Candle wicking was never sold by the yard - that is LAMP wicking, a different article. The unit was wrong before, not just the price.", undefined, 'balls of wicking'),
  raw('lye', 'lye', 'lb', 8, 'hardware', ['tallow'], 'druggists1880', 'Crude potash 8c/lb; Babbitt\'s lye in balls, 2 and 4 doz cases, $1.00/doz = 8.3c per can. Corroborated at Sears 1897: Lewis and Babbitt\'s 9c, Vulcan 8c.'),
  raw('beeswax', 'beeswax', 'lb', 30, 'hardware', ['tallow'], 'sfmarket', 'SF Apr 1879: "Beeswax - moves slowly at 20@25c per pound". SF Nov 1884: "wholesale, 24@27". Independently confirmed across seven separate LA and Sacramento quotations 1879-1885, which sit at 20-25c with remarkable stability. 30c is the retail shelf price over that.'),
  raw('lumber', 'pine board', 'each', 16, 'hardware', ['wood'], 'chroniclingCA', "California RETAIL, which runs well above the eastern wholesale series and is the right figure for this setting. Sacramento Record-Union standing lumber column, 9 Oct 1880: \"Retail prices are as follows: Pine rough state, $20\" per 1,000 feet; 3 Sep 1881: $21. That is about 2c per board foot against Aldrich's eastern wholesale 0.95-1.3c. A pine board here is a 1in x 12in x 8ft board, i.e. 8 board feet, so 16c. (A full 12ft board would be 24c.)", undefined, 'pine boards'),
  raw('charcoal', 'charcoal', 'bushel', 12, 'hardware', ['metal'], 'estimated', 'STILL UNSOURCED, and probably LOW. No retail charcoal price surfaced in the California papers. The one hard figure found is a wage, not a price: a standing Sacramento employment advertisement of Mar 1885 offering "a man to burn charcoal, 12 cents per sack". That coincidentally matches this placeholder but is evidence against it, since retail must be a multiple of the burning wage. Left unchanged pending a real quotation rather than moved on a guess.'),
]

// --- equipment -------------------------------------------------------------

const equip = (
  id: string,
  name: string,
  listPrice: number,
  durability: 'sturdy' | 'standard' | 'complex',
  tags: string[],
  blurb: string,
  source: SourceKey,
  derivation?: string,
): PricedItem => {
  const item: PricedItem = {
    id, name, kind: 'equipment', unit: 'each', listPrice,
    durability, supplier: 'appliance', tags, blurb, source,
  }
  if (derivation) item.derivation = derivation
  return item
}

export const EQUIPMENT: PricedItem[] = [
  equip('oven', 'cast-iron cook stove', 1800, 'sturdy', ['baking'], 'Six lids, a firebox and a great deal of heat. Everything baked comes out of this.', 'chroniclingCA', 'California direct: L. L. Lewis & Co., Sacramento, 1 Jan 1880 - "they sell stoves from $10 to $200, suiting all classes of people"; and 28 May 1885 - "STOVES AND RANGES from $25 up (all complete), with 36 pieces of furniture". So a plain cook stove starts at $10 and a complete range at $25. Corroborated by Sears 1897: Star Sunshine $12.60-$16.68 before pipe and a $3.50 set of stove furniture. $18 is a fair mid-point for a plain stove, complete.'),
  equip('mill', 'hand gristmill', 500, 'sturdy', ['milling'], 'Turns wheat into flour, one stiff armful at a time.', 'sears1897', '"Our $3.65 Grist Mill ... everything that is ground at a custom mill, except fine bolted family flour." Sears is a floor, so about $5.00 at an 1880s California hardware store. The old $8.00 was over twice the only sourced figure.'),
  equip('sewingmachine', 'sewing machine', 2800, 'complex', ['sewing'], 'A treadle machine in a walnut cabinet. Does in an hour what a needle does in a day.', 'sears1897', '#91015 Automatic Drop Desk Cabinet Minnesota at $27.45 delivered; cheaper New Queen machines at $19.50 and $22.50. Sears own comparison: "A machine as good as a Minnesota with the cheapest kind of cabinet would cost at retail AT LEAST $45.00." California corroboration is indirect but useful: 1880s CA sewing-machine advertisements almost never printed a price, but the Los Angeles County delinquent tax lists of Jan-Feb 1882 itemise ASSESSED values of household machines at $5, $10, $20 and $25 - and assessors valued used goods below new, so $28 new is consistent.'),
  equip('forge', 'forge and bellows', 1400, 'sturdy', ['smithing'], 'Brick, charcoal and a bellows that wheezes like an old dog.', 'sears1897', 'Two independent anchors converging on ~$14: Sears 1897 blower forges #11606 $14.33 and #11608 $13.50; Sargent 1874 blacksmiths bellows alone at $8.00 (20in) to $17.00 (36in).'),
  equip('anvil', 'anvil', 1050, 'sturdy', ['smithing'], 'A hundredweight of iron that will outlive everyone in this town.', 'sears1897', '#11626 Peter Wright wrought iron with steel face, sold by the pound: 85-500 lb at 10.5c/lb. The blurb says a hundredweight, so 100 lb x 10.5c = $10.50. (Cast-iron anvils, which Sears declines to guarantee, ran $4.90-$5.55.)'),
  equip('churn', 'butter churn', 300, 'sturdy', ['dairy'], 'A barrel, a paddle and a good deal of patience.', 'sears1897', 'Star Barrel Churn #16936, taking 2 to 7 gallons of cream, $3.40. A one-cow household churn is the bottom of that range.'),
  equip('kettle', 'soap kettle', 200, 'sturdy', ['tallow'], 'A great iron pot for boiling things you would not wish to smell.', 'sears1897', '#16128 sugar or wash kettles with bails: 21.5 gal, 52 lb, $2.00. A soap kettle is a ~20-gallon article. The old $4.00 was about double.'),
  equip('moulds', 'candle moulds', 75, 'standard', ['tallow'], 'Tin tubes in a frame. Twelve candles at a go.', 'estimated', 'WEAK DERIVATION, not a citation. Absent from Sears 1897 (home candle-dipping was commercially dead by then and Sears sells finished candles instead), from Wards 1878 (dry goods only) and from Sargent 1874 (moulds are tinware, not hardware). A 12-tube tin mould is broadly the class of Sears #16840 wash boilers at 75-93c.'),
  equip('bench', 'workbench and hand tools', 600, 'standard', ['wood'], 'A vice, a plane, a saw and somewhere to lean on.', 'sears1897', 'Built from named items: bench vise $1.00, 26in hand saw 55c, jack plane 40c, smooth plane 36c, nail-holding hammer 75c, bit brace ~30c. Tools alone about $3.35, plus the bench, chisels and a square.'),
  equip('loom', 'hand loom', 2200, 'complex', ['cloth'], 'Takes up half the back room and most of your afternoon.', 'estimated', 'UNSOURCED, and possibly anachronistic as a retail good: hand looms were not a normal catalogue article in the 1880s and the first catalogued American one post-dates the setting. See docs/price-research.md 3.'),
]

// --- finished goods --------------------------------------------------------

const made = (
  id: string,
  name: string,
  unit: string,
  tags: string[],
  shelfLifeDays?: number,
  plural?: string,
): ItemDef => {
  const item: ItemDef = { id, name, kind: 'finished', unit, tags }
  if (shelfLifeDays !== undefined) item.shelfLifeDays = shelfLifeDays
  if (plural) item.plural = plural
  return item
}

export const FINISHED: ItemDef[] = [
  made('bread', 'loaf of bread', 'each', ['baking', 'daily'], 3, 'loaves of bread'),
  made('applepie', 'apple pie', 'each', ['baking'], 4, 'apple pies'),
  made('pumpkinpie', 'pumpkin pie', 'each', ['baking'], 4, 'pumpkin pies'),
  made('biscuits', 'biscuits', 'dozen', ['baking', 'daily'], 5),
  made('cornbread', 'cornbread', 'each', ['baking', 'daily'], 4, 'cornbreads'),
  made('cake', 'seed cake', 'each', ['baking', 'fine'], 6, 'seed cakes'),
  made('gingerbread', 'gingerbread', 'each', ['baking'], 7, 'gingerbreads'),
  made('groundflour', 'milled flour', 'lb', ['grain', 'baking']),
  made('churnedbutter', 'churned butter', 'lb', ['dairy'], 18),
  made('workshirt', 'work shirt', 'each', ['sewing', 'daily'], undefined, 'work shirts'),
  made('calicodress', 'calico dress', 'each', ['sewing'], undefined, 'calico dresses'),
  made('sundaydress', 'Sunday dress', 'each', ['sewing', 'fine'], undefined, 'Sunday dresses'),
  made('apron', 'apron', 'each', ['sewing', 'daily'], undefined, 'aprons'),
  made('trousers', 'pair of trousers', 'each', ['sewing'], undefined, 'pairs of trousers'),
  made('quilt', 'quilt', 'each', ['sewing', 'fine'], undefined, 'quilts'),
  made('candles', 'candles', 'dozen', ['tallow', 'daily']),
  made('soap', 'bar of soap', 'each', ['tallow', 'daily'], undefined, 'bars of soap'),
  made('horseshoes', 'set of horseshoes', 'each', ['smithing'], undefined, 'sets of horseshoes'),
  made('nails', 'nails', 'lb', ['smithing', 'daily']),
  made('hinges', 'pair of hinges', 'each', ['smithing'], undefined, 'pairs of hinges'),
  made('hoe', 'hoe', 'each', ['smithing'], undefined, 'hoes'),
  made('bucket', 'wooden bucket', 'each', ['wood'], undefined, 'wooden buckets'),
  made('stool', 'three-legged stool', 'each', ['wood'], undefined, 'stools'),
  made('woolcloth', 'woven wool cloth', 'yard', ['cloth']),
]

// --- books and recipes -----------------------------------------------------

export const BOOKS: BookDef[] = [
  { id: 'baking', title: 'The Practical Housekeeper: Breads and Pastry', hours: 4, fee: 5, tags: ['baking'] },
  { id: 'milling', title: 'On Grain and Its Grinding', hours: 3, fee: 5, tags: ['milling'] },
  { id: 'dressmaking', title: "The Complete Dressmaker's Assistant", hours: 5, fee: 5, tags: ['sewing'] },
  { id: 'tallow', title: 'Soap and Candle Making for the Household', hours: 3, fee: 5, tags: ['tallow'] },
  { id: 'smithing', title: 'The Village Blacksmith, Illustrated', hours: 5, fee: 5, tags: ['smithing'] },
  { id: 'dairy', title: 'Butter, Cheese and the Dairy', hours: 3, fee: 5, tags: ['dairy'] },
  { id: 'woodwork', title: 'Homely Woodwork for Farm and Shop', hours: 4, fee: 5, tags: ['wood'] },
  { id: 'weaving', title: 'The Handloom Weaver', hours: 5, fee: 5, tags: ['cloth'] },
]

export const RECIPES: RecipeDef[] = [
  // baking
  { id: 'r_bread', name: 'bread', book: 'baking', hours: 2, equipment: ['oven'],
    inputs: [{ item: 'flour', qty: 1 }, { item: 'yeast', qty: 1 }, { item: 'salt', qty: 1 }],
    output: { item: 'bread', qty: 2 } },
  { id: 'r_applepie', name: 'apple pie', book: 'baking', hours: 2, equipment: ['oven'],
    inputs: [{ item: 'apple', qty: 4 }, { item: 'flour', qty: 1 }, { item: 'butter', qty: 1 }, { item: 'sugar', qty: 1 }],
    output: { item: 'applepie', qty: 2 } },
  { id: 'r_pumpkinpie', name: 'pumpkin pie', book: 'baking', hours: 2, equipment: ['oven'],
    inputs: [{ item: 'pumpkin', qty: 1 }, { item: 'flour', qty: 1 }, { item: 'egg', qty: 2 }, { item: 'sugar', qty: 1 }],
    output: { item: 'pumpkinpie', qty: 2 } },
  { id: 'r_biscuits', name: 'biscuits', book: 'baking', hours: 1, equipment: ['oven'],
    inputs: [{ item: 'flour', qty: 1 }, { item: 'lard', qty: 1 }, { item: 'milk', qty: 1 }],
    output: { item: 'biscuits', qty: 3 } },
  { id: 'r_cornbread', name: 'cornbread', book: 'baking', hours: 1, equipment: ['oven'],
    inputs: [{ item: 'cornmeal', qty: 2 }, { item: 'egg', qty: 1 }, { item: 'milk', qty: 1 }],
    output: { item: 'cornbread', qty: 2 } },
  { id: 'r_cake', name: 'seed cake', book: 'baking', hours: 3, equipment: ['oven'],
    inputs: [{ item: 'flour', qty: 2 }, { item: 'sugar', qty: 1 }, { item: 'egg', qty: 4 }, { item: 'butter', qty: 1 }, { item: 'currants', qty: 1 }],
    output: { item: 'cake', qty: 2 } },
  { id: 'r_gingerbread', name: 'gingerbread', book: 'baking', hours: 2, equipment: ['oven'],
    inputs: [{ item: 'flour', qty: 2 }, { item: 'molasses', qty: 1 }, { item: 'cinnamon', qty: 1 }, { item: 'butter', qty: 1 }],
    output: { item: 'gingerbread', qty: 3 } },

  // milling
  { id: 'r_flour', name: 'milled flour', book: 'milling', hours: 2, equipment: ['mill'],
    inputs: [{ item: 'wheat', qty: 6 }],
    output: { item: 'groundflour', qty: 5 } },

  // dairy
  { id: 'r_butter', name: 'churned butter', book: 'dairy', hours: 2, equipment: ['churn'],
    inputs: [{ item: 'milk', qty: 5 }],
    output: { item: 'churnedbutter', qty: 1 } },

  // sewing
  { id: 'r_shirt', name: 'work shirt', book: 'dressmaking', hours: 2, equipment: ['sewingmachine'],
    inputs: [{ item: 'shirting', qty: 3 }, { item: 'thread', qty: 1 }, { item: 'buttons', qty: 1 }],
    output: { item: 'workshirt', qty: 1 } },
  { id: 'r_apron', name: 'apron', book: 'dressmaking', hours: 1, equipment: ['sewingmachine'],
    inputs: [{ item: 'calico', qty: 2 }, { item: 'thread', qty: 1 }],
    output: { item: 'apron', qty: 1 } },
  { id: 'r_calicodress', name: 'calico dress', book: 'dressmaking', hours: 4, equipment: ['sewingmachine'],
    inputs: [{ item: 'calico', qty: 8 }, { item: 'thread', qty: 2 }, { item: 'buttons', qty: 1 }],
    output: { item: 'calicodress', qty: 1 } },
  { id: 'r_sundaydress', name: 'Sunday dress', book: 'dressmaking', hours: 6, equipment: ['sewingmachine'],
    inputs: [{ item: 'satinet', qty: 8 }, { item: 'lace', qty: 3 }, { item: 'thread', qty: 2 }, { item: 'buttons', qty: 2 }],
    output: { item: 'sundaydress', qty: 1 } },
  { id: 'r_trousers', name: 'trousers', book: 'dressmaking', hours: 3, equipment: ['sewingmachine'],
    inputs: [{ item: 'ticking', qty: 4 }, { item: 'thread', qty: 1 }, { item: 'buttons', qty: 1 }],
    output: { item: 'trousers', qty: 1 } },
  { id: 'r_quilt', name: 'quilt', book: 'dressmaking', hours: 6, equipment: ['sewingmachine'],
    inputs: [{ item: 'calico', qty: 10 }, { item: 'flannel', qty: 4 }, { item: 'thread', qty: 3 }],
    output: { item: 'quilt', qty: 1 } },

  // tallow
  // One pound of tallow yields about a dozen candles, not two: the trade
  // managed 8 to the pound (Sears sells "Star Candles, 8 to the lb"), and the
  // old recipe was producing roughly three times the historical yield of fat.
  { id: 'r_candles', name: 'candles', book: 'tallow', hours: 2, equipment: ['kettle', 'moulds'],
    inputs: [{ item: 'tallow', qty: 1 }, { item: 'wick', qty: 2 }],
    output: { item: 'candles', qty: 1 } },
  { id: 'r_soap', name: 'soap', book: 'tallow', hours: 3, equipment: ['kettle'],
    inputs: [{ item: 'tallow', qty: 2 }, { item: 'lye', qty: 1 }],
    output: { item: 'soap', qty: 8 } },

  // smithing
  { id: 'r_nails', name: 'nails', book: 'smithing', hours: 2, equipment: ['forge', 'anvil'],
    inputs: [{ item: 'nailrod', qty: 2 }, { item: 'charcoal', qty: 1 }],
    output: { item: 'nails', qty: 2 } },
  { id: 'r_horseshoes', name: 'horseshoes', book: 'smithing', hours: 2, equipment: ['forge', 'anvil'],
    inputs: [{ item: 'iron', qty: 4 }, { item: 'charcoal', qty: 1 }],
    output: { item: 'horseshoes', qty: 1 } },
  { id: 'r_hinges', name: 'hinges', book: 'smithing', hours: 1, equipment: ['forge', 'anvil'],
    inputs: [{ item: 'iron', qty: 2 }, { item: 'charcoal', qty: 1 }],
    output: { item: 'hinges', qty: 2 } },
  { id: 'r_hoe', name: 'hoe', book: 'smithing', hours: 3, equipment: ['forge', 'anvil'],
    inputs: [{ item: 'iron', qty: 5 }, { item: 'charcoal', qty: 2 }, { item: 'lumber', qty: 1 }],
    output: { item: 'hoe', qty: 1 } },

  // woodwork
  { id: 'r_bucket', name: 'wooden bucket', book: 'woodwork', hours: 2, equipment: ['bench'],
    inputs: [{ item: 'lumber', qty: 2 }, { item: 'iron', qty: 1 }],
    output: { item: 'bucket', qty: 1 } },
  { id: 'r_stool', name: 'stool', book: 'woodwork', hours: 2, equipment: ['bench'],
    inputs: [{ item: 'lumber', qty: 2 }],
    output: { item: 'stool', qty: 1 } },

  // weaving
  { id: 'r_woolcloth', name: 'woven wool cloth', book: 'weaving', hours: 4, equipment: ['loom'],
    inputs: [{ item: 'wool', qty: 2 }],
    output: { item: 'woolcloth', qty: 3 } },
]

export const ALL_SUPPLIERS = SUPPLIERS
export const ALL_ITEMS: ItemDef[] = [...RAW_ITEMS, ...EQUIPMENT, ...FINISHED]
