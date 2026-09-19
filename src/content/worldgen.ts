import type { Difficulty, ItemDef, ItemId, RecipeId, World } from '../sim/types'
import { Rng } from '../sim/rng'
import { DIFFICULTIES, STARTING_RECIPES } from '../sim/config'
import { makeProfile, makeTownsfolk, type TownProfile, type Townsperson } from '../sim/demand'
import { ALL_ITEMS, ALL_SUPPLIERS, BOOKS, EQUIPMENT, RECIPES } from './pool'
import { FIRST_NAMES, SHOP_PATTERNS, SILLY_GRAMMAR, SURNAMES, TOWN_GRAMMAR, townPool } from './names'

/**
 * Build one game's world by subsampling the curated pool.
 *
 * The pool is fixed and researched; what varies between games is which trades
 * the town supports, which books the library holds, and what the town wants.
 * That keeps replays fresh without letting prices drift or breaking the
 * calibration harness (design.md 6.1).
 */

/**
 * The trades in the 1880s pool. A game gets a subset.
 *
 * Weaving was removed: hand-weaving cloth at home was obsolete in 1880s
 * California, the loom was not a normal catalogue article, and it was also the
 * branch calibration flagged as most likely to be over-profitable. The sourced
 * wool prices are kept in docs/price-research.md in case a later setting
 * (1600s London, Edo Japan) wants the trade back.
 */
export const TRADES = [
  'baking',
  'milling',
  'sewing',
  'tallow',
  'smithing',
  'dairy',
  'wood',
] as const
export type Trade = (typeof TRADES)[number]

const TRADES_PER_GAME: Record<Difficulty, number> = { easy: 3, medium: 4, hard: 5 }

export interface GeneratedGame {
  world: World
  profile: TownProfile
  townsfolk: Townsperson[]
  town: string
  shopName: string
  startingRecipes: RecipeId[]
  trades: Trade[]
}

function itemsById(items: ItemDef[]): Record<ItemId, ItemDef> {
  return Object.fromEntries(items.map((i) => [i.id, i]))
}

export function generateGame(
  seed: number,
  difficulty: Difficulty,
  playerName: string,
): GeneratedGame {
  const rng = new Rng(seed)
  const cfg = DIFFICULTIES[difficulty]

  // --- which trades this town supports
  const trades = rng.sample([...TRADES], TRADES_PER_GAME[difficulty]) as Trade[]
  const tradeSet = new Set<string>(trades)

  const recipes = RECIPES.filter((r) => {
    const book = BOOKS.find((b) => b.id === r.book)
    return book ? book.tags.some((t) => tradeSet.has(t)) : false
  })

  // --- close over everything those recipes need
  const byId = itemsById(ALL_ITEMS)
  const needed = new Set<ItemId>()
  const pull = (id: ItemId) => {
    if (needed.has(id)) return
    needed.add(id)
    for (const r of recipes) {
      if (r.output.item === id) {
        for (const i of r.inputs) pull(i.item)
        for (const e of r.equipment) needed.add(e)
      }
    }
  }
  for (const r of recipes) {
    pull(r.output.item)
    for (const i of r.inputs) pull(i.item)
    for (const e of r.equipment) needed.add(e)
  }

  // A few staples are always on the grocer's shelf so the shop has something
  // to sell on day one even before any recipe is learned.
  for (const staple of ['coffee', 'rice', 'beans', 'salt', 'sugar']) {
    if (byId[staple]) needed.add(staple)
  }

  const items = [...needed].map((id) => byId[id]).filter((i): i is ItemDef => Boolean(i))
  const books = BOOKS.filter((b) => b.tags.some((t) => tradeSet.has(t)))
  const equipmentInPlay = EQUIPMENT.filter((e) => needed.has(e.id))

  const world: World = {
    items: itemsById(items),
    recipes: Object.fromEntries(recipes.map((r) => [r.id, r])),
    books: Object.fromEntries(books.map((b) => [b.id, b])),
    suppliers: Object.fromEntries(
      ALL_SUPPLIERS.filter(
        (s) => s.id === 'appliance' || items.some((i) => i.supplier === s.id),
      ).map((s) => [s.id, s]),
    ),
  }

  // --- what the town wants: finished goods plus resellable staples
  const sellable = items
    .filter((i) => i.kind === 'finished' || (i.kind === 'raw' && i.tags.includes('staple')))
    .map((i) => i.id)
  const staples = new Set(
    items.filter((i) => i.kind === 'raw' && i.tags.includes('staple')).map((i) => i.id),
  )
  const profile = makeProfile(rng, sellable, cfg, (id) => staples.has(id))

  // --- the town itself
  const town = pickTown(rng, cfg.content.sanitised)
  const shopName = rng
    .pick(SHOP_PATTERNS)
    .replace('{first}', playerName)
    .replace('{town}', town)

  const townsfolk = makeTownsfolk(rng, FIRST_NAMES, SURNAMES, 18)

  // --- three recipes to start with, in every difficulty.
  // Prefer simple ones so the opening is legible: few inputs, and equipment
  // the player could plausibly afford early.
  const affordable = (r: (typeof recipes)[number]) =>
    r.equipment.reduce(
      (n, e) => n + (equipmentInPlay.find((q) => q.id === e)?.listPrice ?? 0),
      0,
    )
  const ranked = [...recipes].sort(
    (a, b) => a.inputs.length + affordable(a) / 1000 - (b.inputs.length + affordable(b) / 1000),
  )
  const startingRecipes = rng
    .sample(ranked.slice(0, Math.max(STARTING_RECIPES, Math.ceil(ranked.length / 2))), STARTING_RECIPES)
    .map((r) => r.id)

  return { world, profile, townsfolk, town, shopName, startingRecipes, trades }
}

function pickTown(rng: Rng, sanitised: boolean): string {
  const roll = rng.next()
  if (roll < 0.6) return rng.pick(townPool(sanitised))
  if (sanitised && roll < 0.85) {
    // Easy mode leans on the silly grammar; the Gold Rush named its camps
    // after whatever amused the miners, so this is in period, not a joke.
    const d = rng.pick(SILLY_GRAMMAR.descriptors)
    return rng.chance(0.25)
      ? `${d}${rng.pick(['ville', 'town'])}`
      : `${d} ${rng.pick(SILLY_GRAMMAR.landforms)}`
  }
  return `${rng.pick(TOWN_GRAMMAR.descriptors)} ${rng.pick(TOWN_GRAMMAR.landforms)}`
}
