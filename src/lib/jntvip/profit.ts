// The one question this app exists to answer: after every fee, am I making money?
//
// The Finance and Bookkeeping pages stop at the net remittance, which is only
// the courier's side of the story. A remittance that looks healthy can still sit
// on top of a loss once the product and the advertising that sold it are counted.
// This module closes that gap by putting all four costs in one statement:
//
//   COD collected  -  courier fees  -  cost of goods  -  ad spend  =  profit
//
// Three deliberate choices, because each could reasonably be made the other way:
//
// 1. Revenue is COD COLLECTED, taken from the statements, not the parcel export.
//    The statements are the money J&T actually took and remitted, verified
//    against the bank. The export is missing parcels dispatched before it starts,
//    so its COD total runs low.
//
// 2. Units are SCALED from the parcel export to the statements' revenue. The
//    export gives the bottle count per parcel, which the statements do not, but
//    it covers slightly fewer parcels. Scaling by the revenue ratio keeps COGS
//    proportional to the revenue it is charged against. It is an estimate, and
//    the page says so.
//
// 3. Returned parcels carry NO cost of goods. The bottles come back and go on
//    the shelf. What a return really costs is the RTS fee plus the outbound
//    shipping already spent on it, and that is reported separately.
//
// All amounts are integer centavos.

import type { JntVipSoaCheckRow, JntVipParcelRow } from './types'
import { directPaymentsBetween } from './directPayments'
import { adSpendBetween, AD_CHARGES, AD_COMPLETE_THROUGH } from './adSpend'
import { BOTTLE_COSTS, PRUDENT_UNIT_COST } from './bottleCost'
import {
  chargeOperatingExpenses,
  variableCostPerBottle,
  OPERATING_EXPENSES,
  type ExpenseCharge,
  type OperatingExpense,
} from './operatingCosts'

export { BOTTLE_COSTS, PRUDENT_UNIT_COST }

export interface ProfitAndLoss {
  from: string
  to: string
  days: number

  revenue: number
  shipping: number
  commission: number
  vat: number
  rtsFee: number
  courierTotal: number
  netRemitted: number

  units: number
  unitCost: number
  cogs: number

  adSpend: number

  /** Running the business: support, fulfilment, utilities. */
  operating: ExpenseCharge[]
  operatingTotal: number
  /** Bottles packed, including those that came back. Fulfilment is charged on these. */
  bottlesFulfilled: number
  /** True when returns could not be counted, so fulfilment is understated. */
  fulfilmentUnderstated: boolean

  profit: number
  margin: number

  /** Parcel counts behind the unit estimate. */
  delivered: number
  returned: number
  rtsRate: number
  /** RTS fees plus the outbound shipping spent on parcels that came back. */
  returnDrag: number

  roas: number
  breakEvenRoas: number
  /** Ad spend the period could bear before profit reaches zero. */
  adCeiling: number
  adHeadroom: number
  adPerDelivered: number
  profitPerDelivered: number

  /** Where one bottle's revenue actually goes, from this period's own figures. */
  perBottle: {
    revenue: number
    product: number
    shipping: number
    codService: number
    ads: number
    operating: number
    profit: number
  }

  /**
   * The last day ad spend is known for. When it falls before the period ends,
   * advertising is understated and the profit above is therefore too high —
   * the single easiest way for this page to mislead, because every other line
   * grows with the statements while this one silently stops.
   */
  adCoverageTo: string | null
  adCoverageShort: boolean

  /** True when units were scaled from an export narrower than the statements. */
  unitsEstimated: boolean
  hasParcels: boolean
}

/** Both live SKUs go out at the same COD price, which is what makes the
 *  bottles-per-parcel inference below possible. */
const REFERENCE_PRICE = BOTTLE_COSTS[0].price

const val = (stated: number | null, computed: number) => stated ?? computed

/**
 * Quantity as the shipper typed it: "3Pc -3 BOTTLES EYE CARE ...".
 *
 * J&T echoes the line back on every parcel, and on the 1,508 waybills where
 * the November export also carries its own "Number Of Items" column the two
 * agree on all but one. It is the only count in the data that was recorded
 * rather than inferred.
 */
const QTY = /^\s*(\d+)\s*Pc/i

/**
 * Bottles in a parcel.
 *
 * Read from the item text, and only inferred from price when there is no item
 * text to read. Inferring it was wrong on 11.3% of parcels, and always in the
 * same direction: because multi-bottle orders are discounted, PHP799 for three
 * bottles divided by the PHP399 single-bottle price rounds to two, and PHP999
 * for four rounds to three. That quietly dropped 181 bottles of product cost
 * and fulfilment — the error only ever UNDERSTATES what was shipped, so it
 * only ever flatters the profit, which is the worst direction for a number
 * someone is deciding whether to keep trading on.
 */
/**
 * DO NOT "improve" this by reading the POS Quantity column. It is always 1.
 *
 * Checked across four POS exports covering 1,830 waybills: GOLDEN EAR sells at
 * PHP398, PHP598, PHP798 and PHP950 and every one of those rows says Quantity 1;
 * EYE CARE's unit price simply equals its COD at PHP399, PHP599 and PHP799. The
 * column counts ORDER LINES, not bottles, and a bundle is one line. Trusting it
 * would charge a three-bottle order for one bottle — the same class of error
 * that cost PHP7,452 when COD was divided by the single-bottle price.
 *
 * The shipper's item text is the only source that states bottles, which is why
 * it is read first and the price fallback exists only for parcels with no text.
 */
export function bottlesIn(p: JntVipParcelRow): number {
  const stated = QTY.exec(p.remarks ?? '')
  if (stated) {
    const n = Number(stated[1])
    if (Number.isFinite(n) && n > 0 && n < 100) return n
  }
  const cod = p.cod
  if (cod <= 0) return 1
  return Math.max(1, Math.round(cod / REFERENCE_PRICE))
}

export function profitAndLoss(
  rows: JntVipSoaCheckRow[],
  parcels: JntVipParcelRow[],
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
): ProfitAndLoss | null {
  if (rows.length === 0) return null

  const sorted = [...rows].sort((a, b) => a.periodFrom.localeCompare(b.periodFrom))
  const from = sorted[0].periodFrom
  const to = sorted[sorted.length - 1].periodTo
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1

  const sum = (f: (s: JntVipSoaCheckRow) => number) => rows.reduce((t, s) => t + f(s), 0)
  // COD from the statements, plus the handful of parcels J&T delivered and
  // collected nothing on where the customer later paid the owner direct. The
  // sale happened and the money arrived; it just never touched J&T's books, so
  // leaving it out would understate revenue and overstate the loss on returns.
  const revenue = sum((s) => val(s.statedCod, s.computedCod)) + directPaymentsBetween(from, to)
  const shipping = sum((s) => val(s.statedShipping, s.computedShipping))
  const commission = sum((s) => val(s.statedCommission, s.computedCommission))
  const vat = sum((s) => val(s.statedVat, s.computedVat))
  const rtsFee = sum((s) => val(s.statedRtsFee, s.computedRtsFee))
  const courierTotal = shipping + commission + vat + rtsFee
  const netRemitted = sum((s) => val(s.statedNet, s.computedNet))

  const inWindow = (d: string | null) => d != null && d >= from && d <= to
  const deliveredParcels = parcels.filter((p) => p.status === 'DELIVERED' && inWindow(p.podDate))
  const returnedParcels = parcels.filter((p) => p.status === 'RETURNED' && inWindow(p.podDate))
  const delivered = deliveredParcels.length
  const returned = returnedParcels.length
  const settled = delivered + returned
  const hasParcels = settled > 0

  // Scale the export's bottle count up to the statements' revenue.
  const exportCod = deliveredParcels.reduce((t, p) => t + (p.cod), 0)
  const rawUnits = deliveredParcels.reduce((t, p) => t + bottlesIn(p), 0)
  const scale = exportCod > 0 ? revenue / exportCod : 1
  const units = hasParcels
    ? Math.round(rawUnits * scale)
    : Math.round(revenue / REFERENCE_PRICE)
  const unitCost = PRUDENT_UNIT_COST
  const cogs = units * unitCost

  const adSpend = adSpendBetween(from, to)
  const lastAdDay = AD_CHARGES.length > 0 ? AD_CHARGES[AD_CHARGES.length - 1].chargedOn : null

  // Fulfilment is warehouse work, so it is charged on every bottle that was
  // PACKED. A parcel that came back was picked and packed exactly like one that
  // landed. Without a parcel export the returns cannot be counted at all, and
  // the page says the figure is low rather than presenting it as complete.
  const returnedUnits = hasParcels
    ? Math.round(returnedParcels.reduce((t, p) => t + bottlesIn(p), 0) * scale)
    : 0
  const bottlesFulfilled = units + returnedUnits
  const operating = chargeOperatingExpenses(days, bottlesFulfilled, expenses, { from, to })
  const operatingTotal = operating.reduce((t, e) => t + e.amount, 0)

  const profit = netRemitted - cogs - adSpend - operatingTotal
  const adCeiling = netRemitted - cogs - operatingTotal

  return {
    from,
    to,
    days,
    revenue,
    shipping,
    commission,
    vat,
    rtsFee,
    courierTotal,
    netRemitted,
    units,
    unitCost,
    cogs,
    adSpend,
    operating,
    operatingTotal,
    bottlesFulfilled,
    fulfilmentUnderstated: !hasParcels,
    profit,
    margin: revenue > 0 ? profit / revenue : 0,
    delivered,
    returned,
    rtsRate: settled > 0 ? returned / settled : 0,
    returnDrag: rtsFee + (settled > 0 ? Math.round((shipping * returned) / settled) : 0),
    roas: adSpend > 0 ? revenue / adSpend : 0,
    breakEvenRoas: adCeiling > 0 ? revenue / adCeiling : 0,
    adCeiling,
    adHeadroom: adCeiling - adSpend,
    adPerDelivered: delivered > 0 ? Math.round(adSpend / delivered) : 0,
    profitPerDelivered: delivered > 0 ? Math.round(profit / delivered) : 0,
    perBottle: {
      revenue: units > 0 ? Math.round(revenue / units) : 0,
      product: unitCost,
      shipping: units > 0 ? Math.round(shipping / units) : 0,
      codService: units > 0 ? Math.round((commission + vat + rtsFee) / units) : 0,
      ads: units > 0 ? Math.round(adSpend / units) : 0,
      operating: units > 0 ? Math.round(operatingTotal / units) : 0,
      profit: units > 0 ? Math.round(profit / units) : 0,
    },
    adCoverageTo: lastAdDay,
    adCoverageShort: lastAdDay != null && lastAdDay < to,
    unitsEstimated: hasParcels && Math.abs(scale - 1) > 0.005,
    hasParcels,
  }
}

/**
 * The economics of one more bottle.
 *
 * This is the number the business actually turns on, and it is invisible on a
 * P&L. Total profit answers "did this period work"; contribution answers "what
 * happens if I sell one more", which is the only question that tells you whether
 * to push. Costs split cleanly in two: those a bottle causes (product, shipping,
 * the COD fee, the ad that found the buyer, packing) and those the calendar
 * causes whether or not anything sells (support, electricity, food).
 *
 * Once the second group is covered, every further bottle drops its whole
 * contribution to the bottom line. That is why profit grows so much faster than
 * sales — and why the break-even count matters more than the margin percentage.
 */
export interface UnitEconomics {
  revenuePerBottle: number
  /** Costs a bottle causes, in the order they occur. */
  variable: { label: string; amount: number }[]
  variableTotal: number
  contribution: number
  /** Costs the calendar causes, not the sale. */
  fixedForPeriod: number
  breakEvenBottles: number
  breakEvenPerDay: number
  actualBottles: number
  actualPerDay: number
  /** Bottles above break-even — the ones that are actually earning. */
  earningBottles: number
}

export function unitEconomics(
  p: ProfitAndLoss,
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
): UnitEconomics | null {
  if (p.units <= 0) return null
  const variable = [
    { label: 'Product', amount: p.perBottle.product },
    { label: 'Shipping', amount: p.perBottle.shipping },
    { label: 'COD service', amount: p.perBottle.codService },
    { label: 'Advertising', amount: p.perBottle.ads },
    { label: 'Fulfilment', amount: variableCostPerBottle(expenses) },
  ]
  const variableTotal = variable.reduce((t, v) => t + v.amount, 0)
  const contribution = p.perBottle.revenue - variableTotal
  const fixedForPeriod = p.operating
    .filter((e) => e.basis !== 'PER_BOTTLE')
    .reduce((t, e) => t + e.amount, 0)
  const breakEvenBottles = contribution > 0 ? Math.ceil(fixedForPeriod / contribution) : 0
  return {
    revenuePerBottle: p.perBottle.revenue,
    variable,
    variableTotal,
    contribution,
    fixedForPeriod,
    breakEvenBottles,
    breakEvenPerDay: breakEvenBottles / p.days,
    actualBottles: p.units,
    actualPerDay: p.units / p.days,
    earningBottles: p.units - breakEvenBottles,
  }
}

/** Bottles needed over the same period to clear a given profit. */
export function bottlesForProfit(u: UnitEconomics, targetProfit: number): number | null {
  if (u.contribution <= 0) return null
  return Math.ceil((targetProfit + u.fixedForPeriod) / u.contribution)
}

/**
 * The same period re-run at a different price.
 *
 * Only the COD service fee moves with price — J&T takes 2.75% plus VAT on it, so
 * 3.08% of the increase goes straight back out. Everything else is unchanged,
 * which is what makes a price rise such a large lever: almost all of it lands in
 * contribution. It assumes volume holds, which is exactly what needs testing.
 */
export function atPrice(u: UnitEconomics, newPrice: number, oldPrice: number) {
  const delta = newPrice - oldPrice
  const contribution = u.contribution + delta - Math.round(delta * 0.0308)
  const breakEvenBottles = contribution > 0 ? Math.ceil(u.fixedForPeriod / contribution) : 0
  return {
    price: newPrice,
    contribution,
    breakEvenBottles,
    profit: (u.actualBottles - breakEvenBottles) * contribution,
  }
}

/**
 * The same profit calculation, run per calendar month.
 *
 * A single figure over the whole period is the most misleading thing this page
 * can show. Across 28 Aug to 14 Oct it reads as a PHP51,668 loss, which is true
 * and useless: late August lost heavily at 0.86x ROAS while the most recent
 * month made money at 2.21x. Blending them reports "losing money" about a
 * business that has already turned, and that is the kind of number someone
 * shuts a working business over.
 *
 * Months are cut on the statement's period END, the same rule the bookkeeping
 * page uses, so a statement spanning a month boundary lands in one month only
 * and no revenue is counted twice.
 */
/**
 * Freight as a share of COD when dispatch and delivery are in step.
 *
 * Measured over the whole run to 30 November 2026: PHP279,095 of shipping
 * against PHP1,412,146 collected. A period near this is reporting a result; a
 * period far above it is reporting a timing difference. Deliberately a
 * constant rather than a rolling figure, so one distorted period cannot move
 * the baseline it is being judged against.
 */
export const NORMAL_SHIPPING_SHARE = 0.1976

/**
 * Advertising as a share of COD when the month's ad spend is fully loaded.
 *
 * PHP778,644 against PHP1,419,481 to 1 December 2026. Advertising is the
 * largest cost in this business by a wide margin and it moves within a narrow
 * band, so a period reporting a small fraction of this is not a cheap period.
 * It is a period whose ad statements have not arrived.
 */
export const NORMAL_AD_SHARE = 0.5485

export interface ProfitPeriod {
  key: string
  label: string
  /** First day the period's statements cover. */
  from: string
  /** Last day the period's statements cover. */
  to: string
  days: number
  statements: number
  revenue: number
  courier: number
  cogs: number
  adSpend: number
  operating: number
  profit: number
  margin: number
  roas: number
  /** False where no parcels cover this month, so its product cost is inferred. */
  hasParcels: boolean
  /**
   * True when the period runs past the last day advertising is fully read.
   *
   * This is the most dangerous state a period can be in, because it looks
   * like the best one. Revenue is counted to the end of the period while ad
   * spend stops early, so margin and ROAS both read far too high — November
   * 2026 showed 33.6% and 4.64x the moment its parcels were loaded, against
   * 9.3% and 2.22x in a fully-costed October. Nothing improved; the costs
   * simply had not arrived.
   */
  adsIncomplete: boolean
  /**
   * Freight billed in this period, which is what makes the skew measurable.
   */
  shipping: number
  /**
   * How far this period's freight-to-COD ratio sits above the normal one.
   *
   * 1.0 is a period that shipped and collected in its usual proportion. Above
   * about 2 the period is not reporting a result, it is reporting a timing
   * difference, and its margin is meaningless.
   */
  dispatchSkew: number
  /**
   * True where the skew is large enough that the margin must not be read.
   *
   * THE 1 DECEMBER STATEMENT IS WHY THIS EXISTS. It billed PHP14,902 of
   * freight — four times a normal day, about 199 parcels, the backlog of
   * failed pickups finally collected — against PHP7,335 of COD, because
   * nothing had been dispatched on 29 or 30 November so the delivery pipeline
   * was empty. It reads as a 201% loss on one day. It is not a loss at all:
   * the COD for those 199 parcels arrives over the following week, roughly
   * PHP78,000 of it.
   *
   * A number like that, shown without a warning beside it, is exactly how
   * someone shuts a working business.
   */
  dispatchSkewed: boolean
  /**
   * Advertising as a share of COD, over the normal share. Near 1 is loaded.
   */
  adShare: number
  /**
   * True where so little ad spend is recorded that the margin is fiction.
   *
   * THE OPPOSITE FAILURE TO dispatchSkewed, AND THE MORE DANGEROUS ONE. On
   * 4 December 2026 the December column read 32.8% and 28.14x ROAS, because
   * three days of real COD had been divided by PHP2,245 of advertising —
   * the tail of an accrual, against a business that spends about PHP9,500 a
   * day. Nothing was wrong with the revenue. The ads simply had not been
   * loaded yet.
   *
   * "Partial" was already shown and was not enough: a reader who sees 28x
   * next to a caveat still sees 28x, and the obvious response to a 28x month
   * is to spend more. A figure that would prompt exactly the wrong action is
   * worse than no figure, so the margin and ROAS are withheld outright.
   */
  adsMissing: boolean
}

/** How finely the statements are grouped before the same sum is run over them. */
export type ProfitGrain = 'month' | 'week'

/**
 * The Monday of the week containing `iso`, as YYYY-MM-DD.
 *
 * Monday rather than Sunday because the business runs a Monday-to-Friday
 * rota with a sixth day on Saturday, so a Sunday-start week would cut the
 * working week in half and put two different rotas in every bucket.
 */
function weekStart(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z')
  const mondayOffset = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - mondayOffset)
  return d.toISOString().slice(0, 10)
}

const SHORT_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "6–12 Nov", or "27 Oct – 2 Nov" when the range crosses a month. */
function rangeLabel(from: string, to: string): string {
  const [, fm, fd] = from.split('-')
  const [, tm, td] = to.split('-')
  const f = `${Number(fd)} ${SHORT_MONTH[Number(fm) - 1]}`
  const t = `${Number(td)} ${SHORT_MONTH[Number(tm) - 1]}`
  if (from === to) return f
  return fm === tm ? `${Number(fd)}–${t}` : `${f} – ${t}`
}

/**
 * The same profit calculation, run over a slice of the statements.
 *
 * Grouping by the statement's CLOSING date is what keeps revenue from being
 * counted twice: a statement spanning a boundary lands in exactly one bucket.
 *
 * Every figure here is a rate or a total for its own bucket, and none of them
 * may be averaged across buckets afterwards. Margin and ROAS especially: the
 * blended 77-day figure is the average of a September that lost ₱120,380 and
 * an October that made ₱55,866, and it describes neither month. That is the
 * whole reason this function exists, and the reason the page shows the
 * buckets above the total rather than below it.
 */
export function profitByPeriod(
  rows: JntVipSoaCheckRow[],
  parcels: JntVipParcelRow[],
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
  grain: ProfitGrain = 'month',
): ProfitPeriod[] {
  const months = new Map<string, JntVipSoaCheckRow[]>()
  for (const r of rows) {
    const k = grain === 'month' ? r.periodTo.slice(0, 7) : weekStart(r.periodTo)
    if (!months.has(k)) months.set(k, [])
    months.get(k)!.push(r)
  }

  return [...months.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, group]) => {
      const sorted = [...group].sort((a, b) => a.periodFrom.localeCompare(b.periodFrom))
      const from = sorted[0].periodFrom
      const to = sorted[sorted.length - 1].periodTo
      const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1

      const sum = (f: (s: JntVipSoaCheckRow) => number) => group.reduce((t, s) => t + f(s), 0)
      // Same rule as the period total above: statement COD plus the parcels
      // J&T collected nothing on where the customer paid the owner direct.
      const revenue = sum((s) => val(s.statedCod, s.computedCod)) + directPaymentsBetween(from, to)
      const courier =
        sum((s) => val(s.statedShipping, s.computedShipping)) +
        sum((s) => val(s.statedCommission, s.computedCommission)) +
        sum((s) => val(s.statedVat, s.computedVat)) +
        sum((s) => val(s.statedRtsFee, s.computedRtsFee))

      const inWindow = (d: string | null) => d != null && d >= from && d <= to
      const delivered = parcels.filter((p) => p.status === 'DELIVERED' && inWindow(p.podDate))
      const returned = parcels.filter((p) => p.status === 'RETURNED' && inWindow(p.podDate))
      const hasParcels = delivered.length > 0

      // With parcels, count bottles. Without, infer from revenue at the
      // reference price — stated as inferred rather than passed off as counted.
      const units = hasParcels
        ? Math.round(delivered.reduce((t, p) => t + bottlesIn(p), 0) * (revenue / Math.max(1, delivered.reduce((t, p) => t + p.cod, 0))))
        : Math.round(revenue / REFERENCE_PRICE)
      const packed = units + (hasParcels ? returned.reduce((t, p) => t + bottlesIn(p), 0) : 0)
      const cogs = units * PRUDENT_UNIT_COST
      const adSpend = adSpendBetween(from, to)
      const operating = chargeOperatingExpenses(days, packed, expenses, { from, to }).reduce((t, e) => t + e.amount, 0)
      const profit = revenue - courier - cogs - adSpend - operating

      // Freight is billed on DISPATCH and COD arrives on DELIVERY, a median
      // of two days later and up to six. Over a long period the two line up;
      // over a short one at the leading edge they do not, and the gap is not
      // a result, it is a calendar artefact. Measuring the period's own
      // freight-to-COD ratio against the business's normal one puts a number
      // on exactly how much of the margin is artefact.
      const shipping = sum((s) => val(s.statedShipping, s.computedShipping))
      const share = revenue > 0 ? shipping / revenue : 0
      const dispatchSkew = NORMAL_SHIPPING_SHARE > 0 ? share / NORMAL_SHIPPING_SHARE : 0

      // Half the normal share is the line. Advertising has never run below
      // about 45% of COD in a fully loaded month, so a period under ~27% is
      // not a cheap period, it is an unloaded one.
      const adShare = revenue > 0 && NORMAL_AD_SHARE > 0 ? adSpend / revenue / NORMAL_AD_SHARE : 1

      return {
        key,
        from,
        to,
        adsIncomplete: to > AD_COMPLETE_THROUGH,
        shipping,
        dispatchSkew,
        dispatchSkewed: dispatchSkew >= 2,
        adShare,
        adsMissing: revenue > 0 && adShare < 0.5,
        label:
          grain === 'month'
            ? new Date(key + '-01T00:00:00Z').toLocaleString('en-PH', {
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
              })
            : rangeLabel(from, to),
        days,
        statements: group.length,
        revenue,
        courier,
        cogs,
        adSpend,
        operating,
        profit,
        margin: revenue > 0 ? profit / revenue : 0,
        roas: adSpend > 0 ? revenue / adSpend : 0,
        hasParcels,
      }
    })
}

/**
 * Month-by-month, the original entry point.
 *
 * Kept as a wrapper rather than replaced at every call site: several pages
 * reason specifically in months (the take-home page pays a monthly wage, the
 * levers page rebuilds a month's fixed costs), and a rename would have made
 * those read as though they accepted any grain.
 */
export function profitByMonth(
  rows: JntVipSoaCheckRow[],
  parcels: JntVipParcelRow[],
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
): ProfitPeriod[] {
  return profitByPeriod(rows, parcels, expenses, 'month')
}

export interface CostLine {
  key: string
  label: string
  amount: number
  share: number
  color: string
  note: string
}

/**
 * The cost stack, largest first, so the biggest lever is the top row.
 *
 * Four series rather than five: shipping, commission and VAT are all what the
 * courier charges to move and collect, and splitting VAT off its own commission
 * would add a hue for 0.3% of revenue. The categorical order is fixed, so a
 * period where one line vanishes does not repaint the others.
 */
export function costStack(p: ProfitAndLoss): CostLine[] {
  const share = (n: number) => (p.revenue > 0 ? n / p.revenue : 0)
  return [
    { key: 'ads', label: 'Meta ads', amount: p.adSpend, share: share(p.adSpend), color: 'var(--series-blue)', note: 'What you paid to find the buyer' },
    { key: 'shipping', label: 'Shipping', amount: p.shipping, share: share(p.shipping), color: 'var(--series-aqua)', note: 'Billed on dispatch, whether or not it lands' },
    { key: 'cogs', label: 'Product', amount: p.cogs, share: share(p.cogs), color: 'var(--series-orange)', note: `${p.units} bottles at \u20b1${(p.unitCost / 100).toFixed(2)}` },
    { key: 'cod', label: 'COD service', amount: p.commission + p.vat + p.rtsFee, share: share(p.commission + p.vat + p.rtsFee), color: 'var(--series-violet)', note: '2.75% commission, VAT on it, and RTS fees' },
    { key: 'operating', label: 'Running the business', amount: p.operatingTotal, share: share(p.operatingTotal), color: 'var(--series-yellow)', note: 'Support, warehouse fulfilment, electricity and food' },
  ].filter((l) => l.amount > 0)
}
