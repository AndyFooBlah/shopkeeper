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
  ward1878: {
    label: 'Montgomery Ward & Co., Catalogue and Price List No. 21, Spring & Summer 1878',
    url: 'https://archive.org/details/Montgomery57041',
    note: 'Chicago mail-order. Runs roughly 10-15% under an 1880s country-store shelf price. NB the OCR lives at Recno57041_djvu.txt, not the item identifier.',
  },
  aldrich1893: {
    label: 'Aldrich Report (S. Rep. 1394, 52d Cong. 2d sess., 1893), Table XI: Wholesale Prices for 52 Years',
    url: 'https://archive.org/details/cu31924066506274',
    note: 'WHOLESALE, eastern US, continuous 1840-1891. A retail uplift is applied wherever used and stated in the derivation. The tables are three-column and OCR interleaves decades, so every figure used here was date-checked by eye.',
  },
  sears1897: {
    label: 'Sears, Roebuck & Co. Consumers Guide No. 104, Spring 1897',
    url: 'https://archive.org/details/sears-roebuck-catalog-104-spring-1897',
    note: 'Post-dates the setting and Sears was a deep discounter, so these read as a FLOOR for 1880s California rather than a midpoint.',
  },
  sargent1874: {
    label: 'Sargent & Co., Price List and Illustrated Catalogue of Hardware, 1874',
    url: 'https://archive.org/details/pricelistillustr01sarg',
    note: "Manufacturer's list. Used for the blacksmiths' bellows.",
  },
  druggists1880: {
    label: 'Morrisson, Plummer & Co., The Druggists\' Ready Reference, Chicago, 1880',
    url: 'https://archive.org/details/druggistsreadyre00morr_2',
    note: 'Wholesale druggists\' list, correctly dated to 1880. Used for potash and lye.',
  },
  sfmarket: {
    label: 'San Francisco produce market quotations, 1879 and 1884',
    url: 'https://www.loc.gov/resource/sn85042459/1879-04-13/ed-1/?sp=1',
    note: 'Actual California figures: the SF market column in the Daily Los Angeles Herald, 13 Apr 1879, and the American Bee Journal v.20 no.47, 19 Nov 1884. Used for honey and beeswax.',
  },
  chroniclingCA: {
    label: 'California newspapers, 1878-1885 (Chronicling America)',
    url: 'https://www.loc.gov/collections/chronicling-america/?fa=location_state:california',
    note: "Sacramento Daily Record-Union and Daily Los Angeles Herald market columns and advertisements, transcribed from ALTO OCR. The best evidence in the pool because it is actual California retail and wholesale rather than an eastern or mail-order proxy. Small-type 1880s price tables OCR badly - fraction glyphs come through as J/j/i/{ - so only figures whose integer part is unambiguous are used.",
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
