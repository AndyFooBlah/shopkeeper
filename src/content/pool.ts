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
  raw('salt', 'salt', 'lb', 1, 'grocer', ['baking'], 'estimated'),
  raw('lard', 'lard', 'lb', 7, 'grocer', ['baking'], 'oldWest', '7c/lb, 1878.', 90),
  raw('rice', 'rice', 'lb', 6, 'grocer', ['staple'], 'oldWest', '6c/lb, 1878.'),
  raw('beans', 'dried beans', 'lb', 5, 'grocer', ['staple'], 'oldWest', '8c/quart, 1878; a quart of dried beans is about 1.6 lb.'),
  raw('coffee', 'coffee', 'lb', 26, 'grocer', ['staple'], 'oldWest', '26c/lb roasted, 1878.'),
  raw('tea', 'tea', 'lb', 60, 'grocer', ['staple'], 'oldWest', '60c/lb oolong, 1878.'),
  raw('molasses', 'molasses', 'quart', 7, 'grocer', ['baking'], 'oldWest', '25c/gallon, 1878.'),
  raw('yeast', 'yeast cake', 'each', 2, 'grocer', ['baking'], 'estimated', undefined, 21, 'yeast cakes'),
  raw('cinnamon', 'cinnamon', 'oz', 4, 'grocer', ['baking', 'spice'], 'lincoln1884', 'Cloves/cassia 15c per quarter pound = ~3.75c/oz.'),
  raw('raisins', 'raisins', 'lb', 18, 'grocer', ['baking'], 'lincoln1884', '18c/lb, 1884.'),
  raw('currants', 'dried currants', 'lb', 10, 'grocer', ['baking'], 'lincoln1884', '10c/lb, 1884.'),

  // farm wagon
  raw('apple', 'apple', 'each', 2, 'farm', ['fruit', 'baking'], 'lincoln1884', 'A peck of apples 50c (1884); a peck holds roughly 30 apples.', 25, 'apples'),
  raw('egg', 'egg', 'each', 2, 'farm', ['baking'], 'lincoln1884', '3c each in Boston, 1884; a shade less from a farm wagon.', 20, 'eggs'),
  raw('butter', 'butter', 'lb', 25, 'farm', ['baking', 'dairy'], 'lincoln1884', '1 cup 20c (1884); a cup of butter is about half a pound.', 18),
  raw('milk', 'milk', 'quart', 5, 'farm', ['dairy'], 'lincoln1884', 'Cup 2c = 8c/quart retail; less direct from the wagon.', 3),
  raw('potato', 'potato', 'lb', 2, 'farm', ['vegetable'], 'lincoln1884', 'A peck 25c (1884); a peck of potatoes is about 15 lb.', 60, 'potatoes'),
  raw('pumpkin', 'pumpkin', 'each', 5, 'farm', ['vegetable', 'baking'], 'estimated', undefined, 45, 'pumpkins'),
  raw('honey', 'honey', 'lb', 15, 'farm', ['baking'], 'estimated'),
  raw('wool', 'raw wool', 'lb', 22, 'farm', ['cloth'], 'estimated'),

  // dry goods
  raw('calico', 'calico', 'yard', 10, 'drygoods', ['cloth'], 'dawson1881', 'Print fabric 9.5c/yard, 1881.'),
  raw('shirting', 'brown shirting', 'yard', 9, 'drygoods', ['cloth'], 'oldWest', '8-9c/yard, 1860-1882.'),
  raw('ticking', 'ticking', 'yard', 18, 'drygoods', ['cloth'], 'oldWest', '17-18c/yard, 1860-1882.'),
  raw('satinet', 'satinet', 'yard', 56, 'drygoods', ['cloth', 'fine'], 'oldWest', '54-59c/yard, 1860-1882. The good wool cloth.'),
  raw('flannel', 'flannel', 'yard', 25, 'drygoods', ['cloth'], 'estimated'),
  raw('thread', 'spool of thread', 'each', 5, 'drygoods', ['notions'], 'estimated', "Dawson's 30c is a large or wholesale spool; a single retail spool was far less.", undefined, 'spools of thread'),
  raw('buttons', 'buttons', 'dozen', 5, 'drygoods', ['notions'], 'estimated'),
  raw('ribbon', 'ribbon', 'yard', 8, 'drygoods', ['notions'], 'estimated'),
  raw('lace', 'lace', 'yard', 12, 'drygoods', ['notions', 'fine'], 'estimated'),
  raw('leather', 'leather', 'sq ft', 20, 'drygoods', ['leather'], 'estimated'),

  // hardware
  raw('iron', 'bar iron', 'lb', 4, 'hardware', ['metal'], 'estimated'),
  raw('nailrod', 'nail rod', 'lb', 5, 'hardware', ['metal'], 'estimated'),
  raw('tallow', 'tallow', 'lb', 8, 'hardware', ['tallow'], 'estimated'),
  raw('wick', 'candle wick', 'yard', 2, 'hardware', ['tallow'], 'estimated'),
  raw('lye', 'lye', 'lb', 6, 'hardware', ['tallow'], 'estimated'),
  raw('beeswax', 'beeswax', 'lb', 30, 'hardware', ['tallow'], 'estimated'),
  raw('lumber', 'pine board', 'each', 15, 'hardware', ['wood'], 'estimated', undefined, undefined, 'pine boards'),
  raw('charcoal', 'charcoal', 'bushel', 12, 'hardware', ['metal'], 'estimated'),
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
  equip('oven', 'cast-iron cook stove', 1800, 'sturdy', ['baking'], 'Six lids, a firebox and a great deal of heat. Everything baked comes out of this.', 'estimated', 'Period catalogue stoves ran roughly $15-25. Needs a real catalogue figure.'),
  equip('mill', 'hand gristmill', 800, 'sturdy', ['milling'], 'Turns wheat into flour, one stiff armful at a time.', 'estimated'),
  equip('sewingmachine', 'sewing machine', 2800, 'complex', ['sewing'], 'A treadle machine in a walnut cabinet. Does in an hour what a needle does in a day.', 'estimated', 'Singer machines ran roughly $25-40 in the 1880s; catalogue houses undercut them.'),
  equip('forge', 'forge and bellows', 1400, 'sturdy', ['smithing'], 'Brick, charcoal and a bellows that wheezes like an old dog.', 'estimated'),
  equip('anvil', 'anvil', 900, 'sturdy', ['smithing'], 'A hundredweight of iron that will outlive everyone in this town.', 'estimated'),
  equip('churn', 'butter churn', 300, 'sturdy', ['dairy'], 'A barrel, a paddle and a good deal of patience.', 'estimated'),
  equip('kettle', 'soap kettle', 400, 'sturdy', ['tallow'], 'A great iron pot for boiling things you would not wish to smell.', 'estimated'),
  equip('moulds', 'candle moulds', 200, 'standard', ['tallow'], 'Tin tubes in a frame. Twelve candles at a go.', 'estimated'),
  equip('bench', 'workbench and hand tools', 600, 'standard', ['wood'], 'A vice, a plane, a saw and somewhere to lean on.', 'estimated'),
  equip('loom', 'hand loom', 2200, 'complex', ['cloth'], 'Takes up half the back room and most of your afternoon.', 'estimated'),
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
  { id: 'r_candles', name: 'candles', book: 'tallow', hours: 2, equipment: ['kettle', 'moulds'],
    inputs: [{ item: 'tallow', qty: 1 }, { item: 'wick', qty: 2 }],
    output: { item: 'candles', qty: 2 } },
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
