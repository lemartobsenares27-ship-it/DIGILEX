// What one finished bottle costs to put in a box.
//
// This is the only part of the P&L that cannot be read off a statement or a
// receipt — it is built from purchase prices, so it is written down here in full
// and shown on the page rather than appearing as a single unexplained number.
//
// The one arithmetic trap is the capsules. They are bought in bulk and split
// across bottles, so the cost per bottle is the bulk price scaled by the yield,
// not the bulk price itself. Alaska Garlic at PHP155.00 for 500 capsules is not
// PHP155.00 of cost in a bottle that holds 60 — it is PHP18.60. Getting this
// backwards would overstate product cost by roughly eight times and make a
// healthy product look unsellable.
//
// Only the two SKUs currently being sold are listed. A test product that is no
// longer running does not belong in a cost model used to judge live margin.
//
// All amounts are integer centavos.

export interface BottleCostLine {
  label: string
  amount: number
  /** How the figure was arrived at, shown beside it on the page. */
  detail: string
}

export interface BottleCost {
  sku: string
  /** What the capsules are and how the per-bottle share was derived. */
  capsuleSource: string
  /**
   * Set where the build was given as matching another SKU rather than priced
   * from its own receipts. The total is as stated; the line-by-line split is
   * carried across, so a change in one of these components would need the
   * other SKU's figures changed too.
   */
  statedAs?: string
  lines: BottleCostLine[]
  total: number
  price: number
  grossProfit: number
  grossMargin: number
}

/**
 * A bulk price, and the date it started applying.
 *
 * Supplier prices move and will keep moving: Alaska Garlic went from PHP155.00
 * to PHP165.00 a 500-capsule pack at the end of November 2026. Overwriting the
 * old price would recost every month already closed at a price nobody paid in
 * it, which is the same mistake the payroll rows are careful to avoid.
 *
 * So prices are a dated list, oldest first, and a cost is always asked for AS
 * AT a date.
 */
interface BulkPrice {
  /** Inclusive start date, 'YYYY-MM-DD'. Null means "from the beginning". */
  from: string | null
  amount: number
}

interface BottleInput {
  sku: string
  capsuleName: string
  /** What a bulk pack costs, as a dated history. */
  bulkPrice: BulkPrice[]
  /** How many capsules are in that pack. */
  bulkCapsules: number
  /** How many capsules go into one bottle. */
  capsulesPerBottle: number
  /** Everything that is not the capsules, in the order it is assembled. */
  packaging: BottleCostLine[]
  price: number
  statedAs?: string
}

const peso = (c: number) => '₱' + (c / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Scales a bulk purchase down to one bottle.
 *
 * Multiplying before dividing keeps the centavo exact where dividing first would
 * round the per-capsule cost and then multiply the error up by the yield.
 */
function capsuleCost(bulkPrice: number, bulkCapsules: number, capsulesPerBottle: number): number {
  return Math.round((bulkPrice * capsulesPerBottle) / bulkCapsules)
}

/** The price in force on `asOf` — the latest one that had started by then. */
function priceAsOf(history: BulkPrice[], asOf: string): number {
  let chosen = history[0]
  for (const p of history) if (p.from == null || p.from <= asOf) chosen = p
  return chosen.amount
}

function build(i: BottleInput, asOf: string): BottleCost {
  const bulkPrice = priceAsOf(i.bulkPrice, asOf)
  const caps = capsuleCost(bulkPrice, i.bulkCapsules, i.capsulesPerBottle)
  const lines: BottleCostLine[] = [
    {
      label: `${i.capsuleName} capsules`,
      amount: caps,
      detail: `${peso(bulkPrice)} buys ${i.bulkCapsules} capsules, and ${i.capsulesPerBottle} go in a bottle`,
    },
    ...i.packaging,
  ]
  const total = lines.reduce((t, l) => t + l.amount, 0)
  return {
    sku: i.sku,
    capsuleSource: `${i.capsuleName}, ${i.bulkCapsules} capsules for ${peso(bulkPrice)}`,
    statedAs: i.statedAs,
    lines,
    total,
    price: i.price,
    grossProfit: i.price - total,
    grossMargin: (i.price - total) / i.price,
  }
}

/**
 * The day Alaska Garlic went from PHP155.00 to PHP165.00 a 500-capsule pack,
 * as reported by the owner on 30 Nov 2026.
 *
 * Dated rather than applied retroactively: every month before this was costed
 * at a price that was actually paid, and should stay that way. If the real
 * change was earlier, move this one constant and every figure follows.
 */
export const GARLIC_ROSE_ON = '2026-11-30'

const BOTTLE = { label: 'Bottle', amount: 1100, detail: 'The empty bottle itself' }
const FOAM = { label: 'Foam seal', amount: 100, detail: 'Under the cap' }
const SHRINK = { label: 'Shrink wrap', amount: 100, detail: 'Tamper band' }

const STICKER = { label: 'Sticker', amount: 300, detail: 'Printed sticker' }

/**
 * All four SKUs that ship.
 *
 * GOLDEN EAR and ALMUTRIA were missing from this list long after they started
 * selling, which is why they are worth a note. They were found in the parcel
 * export rather than supplied as a list, and their build was given as matching
 * TESTOMAXX's — same capsule cost, same bottle, same seal, wrap and sticker,
 * PHP40.00. That is recorded as stated, with `statedAs` set so the page says
 * so rather than implying four independently priced builds.
 *
 * They do NOT sell at the same price. TESTOMAXX and EYE CARE go out at
 * PHP399.00, GOLDEN EAR and ALMUTRIA at PHP398.00 — read from the COD actually
 * collected on 406 single-bottle parcels, every one of them PHP398.00, not
 * from anybody's price list. One peso on PHP358 of contribution is immaterial
 * to a decision and would be an error to carry anyway.
 */
const RECIPES: BottleInput[] = [
  {
    sku: 'EYE CARE',
    capsuleName: 'Alaska Garlic',
    bulkPrice: [
      { from: null, amount: 15500 },
      { from: GARLIC_ROSE_ON, amount: 16500 },
    ],
    bulkCapsules: 500,
    capsulesPerBottle: 60,
    packaging: [BOTTLE, FOAM, SHRINK, { label: 'Label', amount: 300, detail: 'Printed wrap label' }],
    price: 39900,
  },
  {
    sku: 'TESTOMAXX',
    capsuleName: 'Alingatong',
    bulkPrice: [{ from: null, amount: 8000 }],
    bulkCapsules: 100,
    capsulesPerBottle: 30,
    packaging: [BOTTLE, FOAM, SHRINK, STICKER],
    price: 39900,
  },
  {
    sku: 'GOLDEN EAR',
    capsuleName: 'Alingatong',
    bulkPrice: [{ from: null, amount: 8000 }],
    bulkCapsules: 100,
    capsulesPerBottle: 30,
    packaging: [BOTTLE, FOAM, SHRINK, STICKER],
    price: 39800,
    statedAs: 'TESTOMAXX',
  },
  {
    sku: 'ALMUTRIA',
    capsuleName: 'Alingatong',
    bulkPrice: [{ from: null, amount: 8000 }],
    bulkCapsules: 100,
    capsulesPerBottle: 30,
    packaging: [BOTTLE, FOAM, SHRINK, STICKER],
    price: 39800,
    statedAs: 'TESTOMAXX',
  },
  // BELLY SLIM PLUS is built like EYE CARE, not like TESTOMAXX.
  //
  // It was first recorded as a PHP40 TESTOMAXX-style build on the owner's
  // word. They then corrected it: BELLY SLIM carries 60 capsules a bottle and
  // takes EYE CARE's printed wrap label, not the sticker. That is EYE CARE's
  // build exactly, so it carries EYE CARE's cost.
  //
  // The correction REDUCES its cost, which is the uncomfortable direction —
  // a cheaper build makes a product look better, so it is worth being explicit
  // that this came from the owner describing the physical bottle rather than
  // from anything that flatters the number.
  {
    sku: 'BELLY SLIM PLUS',
    capsuleName: 'Alaska Garlic',
    bulkPrice: [
      { from: null, amount: 15500 },
      { from: GARLIC_ROSE_ON, amount: 16500 },
    ],
    bulkCapsules: 500,
    capsulesPerBottle: 60,
    packaging: [BOTTLE, FOAM, SHRINK, { label: 'Label', amount: 300, detail: 'Printed wrap label' }],
    price: 39800,
    statedAs: 'EYE CARE',
  },
]

export const bottleCost = (sku: string) => BOTTLE_COSTS.find((b) => b.sku === sku) ?? null

/**
 * The cost used when the SKU mix behind a period cannot be resolved.
 *
 * The dearest of the four, deliberately: an unknown mix should understate
 * profit rather than flatter it. Three of the four build at PHP40.00 and only
 * EYE CARE is cheaper, at PHP34.60, so the spread is PHP5.40 and the choice
 * moves the bottom line very little — which is the point. It is a safe
 * default, not a guess that matters.
 */
const today = () => new Date().toISOString().slice(0, 10)

/** Every bottle cost as at a date. Defaults to today. */
export function bottleCostsAsOf(asOf: string = today()): BottleCost[] {
  return RECIPES.map((r) => build(r, asOf))
}

export const BOTTLE_COSTS: BottleCost[] = bottleCostsAsOf()

/**
 * The dearest bottle, used wherever a single conservative figure is needed.
 *
 * Deliberately the MAXIMUM across products, not an average: the aggregate P&L
 * does not know which product a parcel held, so it charges the most expensive
 * one. The garlic rise does not move this at all — PHP35.80 is still below the
 * PHP40.00 the Alingatong products cost — which is why headline profit is
 * unaffected by it.
 */
export const PRUDENT_UNIT_COST = Math.max(...BOTTLE_COSTS.map((b) => b.total))
