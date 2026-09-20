import type { ItemDef, World } from '../sim/types'

/**
 * Coarse shelves for the back room.
 *
 * The pool's `tags` are fine-grained and overlap; these are the handful of
 * headings a shopkeeper would actually keep things under. The order of this
 * list is the order the shelves appear in, and it never changes.
 */
export const CATEGORIES = [
  'Made and ready',
  'Food and baking',
  'Cloth and notions',
  'Iron and hardware',
  'Tallow and soap',
  'Timber',
  'Other goods',
] as const

export type Category = (typeof CATEGORIES)[number]

const BY_TAG: [string, Category][] = [
  ['baking', 'Food and baking'],
  ['grain', 'Food and baking'],
  ['dairy', 'Food and baking'],
  ['fruit', 'Food and baking'],
  ['vegetable', 'Food and baking'],
  ['spice', 'Food and baking'],
  ['staple', 'Food and baking'],
  ['cloth', 'Cloth and notions'],
  ['notions', 'Cloth and notions'],
  ['leather', 'Cloth and notions'],
  ['metal', 'Iron and hardware'],
  ['tallow', 'Tallow and soap'],
  ['wood', 'Timber'],
]

export function categoryOf(item: ItemDef): Category {
  if (item.kind === 'finished') return 'Made and ready'
  for (const [tag, category] of BY_TAG) {
    if (item.tags.includes(tag)) return category
  }
  return 'Other goods'
}

/**
 * Everything the back room should list, whether or not any is on hand.
 *
 * Deliberately wider than "what is in stock". A shelf that empties and then
 * disappears is how the list used to jump about, and a row reading `flour 0`
 * is more use than no row at all — it is half a shopping list.
 */
export function shelfItems(
  world: World,
  inventoryIds: string[],
  signBoardIds: string[],
  knownRecipeIds: string[],
): Record<Category, ItemDef[]> {
  const ids = new Set<string>([...inventoryIds, ...signBoardIds])
  for (const recipeId of knownRecipeIds) {
    const recipe = world.recipes[recipeId]
    if (!recipe) continue
    ids.add(recipe.output.item)
    for (const input of recipe.inputs) ids.add(input.item)
  }

  const shelves = Object.fromEntries(CATEGORIES.map((c) => [c, [] as ItemDef[]])) as Record<
    Category,
    ItemDef[]
  >
  for (const id of ids) {
    const def = world.items[id]
    if (!def || def.kind === 'equipment') continue
    shelves[categoryOf(def)].push(def)
  }
  // Alphabetical within a shelf, so a row never moves because a number changed.
  for (const c of CATEGORIES) shelves[c].sort((a, b) => a.name.localeCompare(b.name))
  return shelves
}
