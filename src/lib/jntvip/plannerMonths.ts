// The calculator, loaded with what a real month actually did.
//
// The planner runs forwards from "if I spend this much at this return". That
// is the right shape for a decision and the wrong shape for a question the
// owner kept asking — what did NOVEMBER do, line by line? So this derives the
// planner's inputs from each month's measured figures, and the same waterfall
// then describes a month that happened instead of one being considered.
//
// EVERY FIELD IS MEASURED, NOT ASSUMED, with one exception noted below. The
// defaults the page shipped with were a snapshot taken in November and they
// went stale without saying so: OPEX sat at PHP50,000 while the real figure
// had moved to PHP68,910 once the second CSR joined, which overstated profit
// by PHP18,910 a month on a page whose whole job is to be trusted.

import type { PlannerInputs } from './planner'
import type { JntVipSoaCheckRow, JntVipParcelRow, JntVipOperatingExpenseRow } from './types'
import { profitByPeriod } from './profit'
import { chargeOperatingExpenses, toOperatingExpenses, OPERATING_EXPENSES } from './operatingCosts'

export interface MonthPreset {
  key: string
  label: string
  inputs: PlannerInputs
  /** True where advertising for the month is not fully loaded. */
  adsIncomplete: boolean
  /** What the books say the month actually made, to check the model against. */
  actualProfit: number
}

const BOTTLE_COST = 4000

/**
 * One preset per month that has statements behind it.
 *
 * `roas` is derived rather than read: the planner multiplies ad spend by ROAS
 * to get GROSS sales before returns, while the books record COD actually
 * COLLECTED. So gross is collected grossed back up by the return rate, and
 * ROAS is that over the month's ad spend. Feeding collected revenue in
 * directly would quietly understate every month by its return rate.
 */
export function monthPresets(
  rows: JntVipSoaCheckRow[],
  parcels: JntVipParcelRow[],
  expenseRows?: JntVipOperatingExpenseRow[],
): MonthPreset[] {
  const expenses = expenseRows?.length ? toOperatingExpenses(expenseRows) : OPERATING_EXPENSES
  const months = profitByPeriod(rows, parcels, expenses, 'month')

  return months
    .filter((m) => m.revenue > 0 && m.days >= 7)
    .map((m) => {
      const inWindow = (d: string | null) => d != null && d >= m.from && d <= m.to
      const delivered = parcels.filter((p) => p.status === 'DELIVERED' && inWindow(p.podDate))
      const returned = parcels.filter((p) => p.status === 'RETURNED' && inWindow(p.podDate))
      const dispatched = parcels.filter((p) => inWindow(p.shipDate))

      const settled = delivered.length + returned.length
      const rtsRate = settled > 0 ? returned.length / settled : 0
      const pricePerParcel =
        delivered.length > 0 ? Math.round(m.revenue / delivered.length) : 0
      const shippingPerParcel =
        dispatched.length > 0
          ? Math.round(dispatched.reduce((t, p) => t + (p.shippingCost ?? 0), 0) / dispatched.length)
          : 0

      // Bottles per parcel, from the parcels themselves where there are any.
      const bottles = delivered.length > 0 ? m.cogs / BOTTLE_COST / delivered.length : 1
      const cogPerParcel = Math.round(bottles * BOTTLE_COST)

      const opex = chargeOperatingExpenses(m.days, 0, expenses, { from: m.from, to: m.to })
        .reduce((t, e) => t + e.amount, 0)
      // chargeOperatingExpenses with zero bottles omits the per-bottle packing,
      // which is a real cost of the month. Take it from the P&L instead of
      // re-deriving a bottle count that could disagree with it.
      const perBottle = m.operating - opex

      const grossSales = rtsRate < 1 ? m.revenue / (1 - rtsRate) : m.revenue
      const roas = m.adSpend > 0 ? grossSales / m.adSpend : 0

      return {
        key: m.key,
        label: m.label.replace(' 2026', ''),
        adsIncomplete: m.adsIncomplete,
        actualProfit: m.profit,
        inputs: {
          adSpend: m.adSpend,
          roas: Math.round(roas * 1e4) / 1e4,
          pricePerParcel,
          cogPerParcel,
          rtsRate: Math.round(rtsRate * 1e4) / 1e4,
          shippingPerParcel,
          codFeeRate: 0.0275,
          vatRate: 0.12,
          opex: opex + perBottle,
          // The one figure nobody has measured. Stated as an assumption on the
          // page rather than buried here.
          rtsRecoveryRate: 0.8,
          days: m.days,
        },
      }
    })
}
