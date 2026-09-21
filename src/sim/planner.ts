import type { GameState, ItemId, RecipeId, SupplierId, World } from './types'
import type { Minor } from './money'
import { availableQty } from './inventory'
import type { DifficultyConfig } from './config'

/**
 * Working out what you would need.
 *
 * "I want to make five pies — what must I buy?" is arithmetic a shopkeeper
 * does on the back of an envelope, and doing it in your head across four
 * ingredients, what is already on the shelf and what is put by for an order is
 * more bookkeeping than the game is asking a child to enjoy. The interesting
 * decisions are what to make and what to charge; this is neither.
 *
 * It counts only stock that is actually free, so goods put by for an order are
 * not quietly spent on the plan.
 */

export interface Requirement {
  item: ItemId
  name: string
  /** Total units the plan calls for. */
  need: number
  /** Units free on the shelf right now. */
  have: number
  /** What must be got hold of. */
  short: number
  supplier?: SupplierId
  unitPrice?: Minor
  /** Cost of the shortfall, where it can be bought. */
  cost: Minor
  /** True when the shortfall can only be made, not bought. */
  mustBeMade: boolean
}

export interface MakePlan {
  recipe: RecipeId
  recipeName: string
  /** What the player asked for. */
  wanted: number
  /** Whole batches needed to cover it. */
  batches: number
  /** What those batches actually yield, which may overshoot. */
  yield: number
  /** Hours of work, at the current time of day. */
  hours: number
  requirements: Requirement[]
  /** Shortfalls grouped the way they would be bought. */
  bySupplier: { supplier: SupplierId; lines: { item: ItemId; qty: number }[]; cost: Minor }[]
  totalCost: Minor
  missingEquipment: ItemId[]
  /** Recipes that would have to be run first, for inputs that cannot be bought. */
  alsoMake: MakePlan[]
}

function recipeFor(world: World, item: ItemId): RecipeId | null {
  const found = Object.values(world.recipes).find((r) => r.output.item === item)
  return found ? found.id : null
}

/**
 * @param hourMul  multiplier on recipe hours — pass the candlelight penalty
 *                 when planning an evening's work.
 */
export function planToMake(
  state: GameState,
  world: World,
  cfg: DifficultyConfig,
  recipeId: RecipeId,
  wanted: number,
  hourMul = 1,
  /** Stock already claimed by an enclosing plan, so a recursion cannot double-spend it. */
  claimed: Record<ItemId, number> = {},
  seen: Set<RecipeId> = new Set(),
): MakePlan | null {
  const recipe = world.recipes[recipeId]
  if (!recipe || seen.has(recipeId)) return null
  const next = new Set(seen)
  next.add(recipeId)

  const batches = Math.max(1, Math.ceil(wanted / recipe.output.qty))
  const requirements: Requirement[] = []
  const alsoMake: MakePlan[] = []

  for (const input of recipe.inputs) {
    const def = world.items[input.item]
    const need = input.qty * batches
    const free = Math.max(0, availableQty(state, input.item) - (claimed[input.item] ?? 0))
    const have = Math.min(free, need)
    const short = Math.max(0, need - have)
    claimed[input.item] = (claimed[input.item] ?? 0) + have

    const buyable = def?.listPrice !== undefined && def.supplier !== undefined
    const req: Requirement = {
      item: input.item,
      name: def?.name ?? input.item,
      need,
      have,
      short,
      cost: buyable ? (def!.listPrice ?? 0) * short : 0,
      mustBeMade: !buyable && short > 0,
    }
    if (buyable) {
      req.supplier = def!.supplier
      req.unitPrice = def!.listPrice
    }
    requirements.push(req)

    // Something that cannot be bought has to be made first.
    if (!buyable && short > 0) {
      const sub = recipeFor(world, input.item)
      if (sub) {
        const subPlan = planToMake(state, world, cfg, sub, short, hourMul, claimed, next)
        if (subPlan) alsoMake.push(subPlan)
      }
    }
  }

  const bySupplierMap = new Map<SupplierId, { lines: { item: ItemId; qty: number }[]; cost: Minor }>()
  for (const r of requirements) {
    if (r.short <= 0 || !r.supplier) continue
    const entry = bySupplierMap.get(r.supplier) ?? { lines: [], cost: 0 }
    entry.lines.push({ item: r.item, qty: r.short })
    entry.cost += r.cost
    bySupplierMap.set(r.supplier, entry)
  }

  return {
    recipe: recipeId,
    recipeName: recipe.name,
    wanted,
    batches,
    yield: recipe.output.qty * batches,
    hours: recipe.hours * batches * cfg.time.productionSpeedMul * hourMul,
    requirements,
    bySupplier: [...bySupplierMap.entries()].map(([supplier, v]) => ({ supplier, ...v })),
    totalCost: requirements.reduce((n, r) => n + r.cost, 0),
    missingEquipment: recipe.equipment.filter((e) => !state.equipment.some((q) => q.item === e)),
    alsoMake,
  }
}

/** Everything a plan implies, its sub-plans included. */
export function planTotals(plan: MakePlan): {
  cost: Minor
  hours: number
  missingEquipment: ItemId[]
  bySupplier: { supplier: SupplierId; lines: { item: ItemId; qty: number }[]; cost: Minor }[]
} {
  const merged = new Map<SupplierId, { lines: Map<ItemId, number>; cost: Minor }>()
  let cost = 0
  let hours = 0
  const kit = new Set<ItemId>()

  const walk = (p: MakePlan) => {
    cost += p.totalCost
    hours += p.hours
    for (const e of p.missingEquipment) kit.add(e)
    for (const s of p.bySupplier) {
      const entry = merged.get(s.supplier) ?? { lines: new Map(), cost: 0 }
      for (const l of s.lines) entry.lines.set(l.item, (entry.lines.get(l.item) ?? 0) + l.qty)
      entry.cost += s.cost
      merged.set(s.supplier, entry)
    }
    for (const sub of p.alsoMake) walk(sub)
  }
  walk(plan)

  return {
    cost,
    hours,
    missingEquipment: [...kit],
    bySupplier: [...merged.entries()].map(([supplier, v]) => ({
      supplier,
      lines: [...v.lines.entries()].map(([item, qty]) => ({ item, qty })),
      cost: v.cost,
    })),
  }
}
