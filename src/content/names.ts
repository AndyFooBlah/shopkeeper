import namesData from '../../data/names.json'

/**
 * Name pools. `easy_ok: false` entries are withheld from Easy mode, where the
 * history behind a real place name is not age-appropriate without context
 * (design.md 15).
 */
interface TownEntry {
  name: string
  county: string
  easy_ok: boolean
  note?: string
}

const data = namesData as unknown as {
  historical_towns: TownEntry[]
  historical_towns_silly: { easy_ok: string[]; withheld_from_easy: { names: string[] } }
  invented_town_grammar: { descriptors: string[]; landforms: string[] }
  invented_town_grammar_silly: { descriptors: string[]; landforms: string[]; suffix_forms: string[] }
  player_shop_name_patterns: string[]
  proprietor_surnames: Record<string, string[] | string>
  first_names: { feminine: string[]; masculine: string[] }
}

export const TOWNS = data.historical_towns
export const SILLY_TOWNS = data.historical_towns_silly
export const TOWN_GRAMMAR = data.invented_town_grammar
export const SILLY_GRAMMAR = data.invented_town_grammar_silly
export const SHOP_PATTERNS = data.player_shop_name_patterns

export const SURNAMES: string[] = Object.entries(data.proprietor_surnames)
  .filter(([k, v]) => k !== '_note' && Array.isArray(v))
  .flatMap(([, v]) => v as string[])

export const FIRST_NAMES: string[] = [
  ...data.first_names.feminine,
  ...data.first_names.masculine,
]

/** Real towns available at this difficulty, plus the verified-silly ones. */
export function townPool(sanitised: boolean): string[] {
  const real = TOWNS.filter((t) => !sanitised || t.easy_ok).map((t) => t.name)
  const silly = sanitised
    ? SILLY_TOWNS.easy_ok
    : [...SILLY_TOWNS.easy_ok, ...SILLY_TOWNS.withheld_from_easy.names]
  return [...new Set([...real, ...silly])]
}
