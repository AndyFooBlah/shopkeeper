/**
 * Where the prices come from.
 *
 * Every price in the pool carries one of these keys. Historical figures are
 * sourced, never recalled and never asked of a language model
 * (docs/design.md 6.1). Where a figure is an informed estimate it says so, so
 * the gaps are visible and can be closed against a real catalogue later.
 */
export const PRICE_SOURCES = {
  lincoln1884: {
    label: "Mrs. Lincoln's Boston Cook Book, 1884, market-price table",
    url: 'https://historiccookingschool.com/the-price-of-groceries-in-1884/',
    note: 'Boston retail, 1884. Runs a little dear for rural California; used as an upper anchor.',
  },
  oldWest: {
    label: 'Frontier store price series, 1860-1882',
    url: 'https://www.hhhistory.com/2018/06/what-things-cost-in-old-west.html',
    note: 'Year-by-year staples, cloth and livestock. 1878 and 1882 columns used where available.',
  },
  dawson1881: {
    label: "George Dawson's general store accounts, 1881",
    url: 'https://lindaseccaspina.wordpress.com/2018/06/12/general-store-prices-1881-george-dawsons-store/',
    note: 'Mixes wholesale lots with single items; lot prices divided out and marked where used.',
  },
  wages1880s: {
    label: 'Prices and Wages by Decade, 1880-1889 (University of Missouri)',
    url: 'https://libraryguides.missouri.edu/pricesandwages/1880-1889',
    note: 'Wage anchors: Tombstone gold miner $4/day (1884); ranch hand $30/month; teacher ~$30/month.',
  },
  estimated: {
    label: 'Informed estimate — NOT YET SOURCED',
    url: '',
    note: 'Interpolated from neighbouring sourced figures or from general period knowledge. Replace against a digitised Montgomery Ward or Sears catalogue before launch.',
  },
} as const

export type SourceKey = keyof typeof PRICE_SOURCES

/** Items whose price still needs a real citation. */
export function unsourced<T extends { source: SourceKey; id: string }>(items: T[]): string[] {
  return items.filter((i) => i.source === 'estimated').map((i) => i.id)
}
