// J&T VIP — Profit & Loss.
//
// Every other page in this app stops at the net remittance. That is the courier's
// answer, not the business's: a healthy-looking remittance can still sit on top of
// a loss once the product and the advertising that sold it are paid for. This page
// is the whole statement — COD in, four costs out, one number at the bottom — and
// the break-even it implies, so a bad month is visible before it finishes.

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Target, AlertTriangle, Undo2, Info, FlaskConical, Building2, Gauge, ArrowUpRight } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Card from '../../components/Card'
import { formatNumber, formatPercent } from '../../lib/format'
import { useLiveTable } from '../../hooks/useLiveTable'
import { jntVipDb } from '../../lib/jntvip/db'
import { profitAndLoss, costStack, unitEconomics, bottlesForProfit, atPrice, profitByMonth, profitByPeriod } from '../../lib/jntvip/profit'
import {
  AD_COMPLETE_THROUGH,
  UNREAD_AD_CARDS,
  ACCRUED_AD_SPEND,
  adChargesBetween,
  adSpendBySource,
  accruedBetween,
  AD_CARDS,
} from '../../lib/jntvip/adSpend'
import { BOTTLE_COSTS } from '../../lib/jntvip/bottleCost'
import { fixedCostPerDay, toOperatingExpenses } from '../../lib/jntvip/operatingCosts'
import OperatingExpenseEditor from './OperatingExpenseEditor'
import type { JntVipSoaCheckRow, JntVipParcelRow, JntVipOperatingExpenseRow } from '../../lib/jntvip/types'

const peso = (c: number) =>
  (c < 0 ? '-₱' : '₱') + (Math.abs(c) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Row({ label, amount, note, bold, negative }: { label: string; amount: number; note?: string; bold?: boolean; negative?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <span className={bold ? 'text-sm font-semibold' : 'text-sm'} style={{ color: bold ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
          {label}
        </span>
        {note && (
          <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {note}
          </span>
        )}
      </div>
      <span
        className={`shrink-0 tabular ${bold ? 'text-base font-semibold' : 'text-sm'}`}
        style={{ color: bold ? 'var(--text-primary)' : 'var(--text-secondary)' }}
      >
        {negative ? peso(-amount) : peso(amount)}
      </span>
    </div>
  )
}

export default function JntVipProfit() {
  const rows = useLiveTable(jntVipDb.soaChecks) as JntVipSoaCheckRow[]
  const parcels = useLiveTable(jntVipDb.parcels) as JntVipParcelRow[]
  // The expense rows drive the bottom line, so the page reads them live: an
  // edit that did not move the profit figure would be worse than no editor.
  // Reading only — seeding happens once at startup, never from here.
  const expenseRows = useLiveTable(jntVipDb.operatingExpenses) as JntVipOperatingExpenseRow[]
  const expenses = useMemo(() => toOperatingExpenses(expenseRows), [expenseRows])

  const [grain, setGrain] = useState<'month' | 'week'>('month')

  const p = useMemo(
    () => (expenses.length > 0 ? profitAndLoss(rows, parcels, expenses) : null),
    [rows, parcels, expenses],
  )
  const stack = useMemo(() => (p ? costStack(p) : []), [p])
  const accrued = useMemo(() => (p ? accruedBetween(p.from, p.to) : 0), [p])
  const charges = useMemo(() => (p ? adChargesBetween(p.from, p.to) : []), [p])
  // Split by card. Finding that two cards were paying for ads in parallel is
  // what corrected this figure, so the page shows both rather than one total.
  const adBySource = useMemo(() => (p ? adSpendBySource(p.from, p.to) : { GOTYME: 0, RCBC: 0 }), [p])
  const u = useMemo(() => (p ? unitEconomics(p, expenses) : null), [p, expenses])
  // The blended total is the single most misleading number this page can show,
  // so the periods sit above it.
  //
  // Months are kept separate from whatever grain is on screen. The "it turned"
  // note compares one period against the one before, and at week grain a
  // single quiet week either side would flip that claim back and forth. A
  // month is the shortest span that statement reliably holds for.
  const months = useMemo(() => profitByMonth(rows, parcels, expenses), [rows, parcels, expenses])
  const periods = useMemo(
    () => (grain === 'month' ? months : profitByPeriod(rows, parcels, expenses, 'week')),
    [grain, months, rows, parcels, expenses],
  )
  const latest = months.length > 0 ? months[months.length - 1] : null
  const turned = months.length >= 2 && months[months.length - 2].profit < 0 && latest != null && latest.profit > 0
  // The first period that made money, at whatever grain is showing. Where the
  // line was crossed is the question the blended total cannot answer at all.
  // The card or cards sitting on the fully-verified date, which is the
  // EARLIEST read-through across all of them. Once every card has a statement
  // the limit stops being "nobody has opened this one" and becomes "this one
  // is read least far", and the banner has to say the right thing — otherwise
  // it keeps claiming a card has never been read after the last one arrives.
  const laggards = useMemo(
    () => AD_CARDS.filter((c) => c.completeThrough === AD_COMPLETE_THROUGH).map((c) => c.label),
    [],
  )

  // The span a Meta-wide export covers, as one range.
  //
  // It matters because "unread card" and "unmeasured spend" are different
  // problems and the banner used to conflate them. An export taken across all
  // six ad accounts measures the TOTAL regardless of which card settles it, so
  // inside its window an unread Maya statement changes the attribution and not
  // the amount. Outside it, the same unread card is spend nobody has counted.
  const accrualCover = useMemo(() => {
    if (ACCRUED_AD_SPEND.length === 0) return null
    const from = ACCRUED_AD_SPEND.reduce((a, x) => (x.from < a ? x.from : a), ACCRUED_AD_SPEND[0].from)
    const to = ACCRUED_AD_SPEND.reduce((a, x) => (x.to > a ? x.to : a), ACCRUED_AD_SPEND[0].to)
    return `${from} to ${to}`
  }, [])

  const crossed = useMemo(() => {
    const i = periods.findIndex((x) => x.profit > 0)
    return i > 0 ? periods[i] : null
  }, [periods])

  if (!p) {
    return (
      <div>
        <PageHeader title="Profit &amp; Loss" />
        <Card>
          <p className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            No statements yet. Import them on <strong>SOA Check</strong> and this fills in.
          </p>
        </Card>
      </div>
    )
  }

  const profitable = p.profit > 0
  const verdictColor = profitable ? 'var(--status-good-ink)' : 'var(--status-critical)'
  const Verdict = profitable ? TrendingUp : TrendingDown
  const stackTotal = stack.reduce((t, l) => t + l.amount, 0)

  return (
    <div>
      <PageHeader
        title="Profit &amp; Loss"
        description={`${p.from} to ${p.to} · ${p.days} days · ${formatNumber(rows.length)} statements. COD collected, less every cost, including ads.`}
      />

      {/* Month by month, above the total. Across this whole period the blended
          figure reads as a loss, which is true and useless: the early weeks lost
          heavily and the most recent month makes money. Someone could shut a
          working business over the blended number. */}
      {months.length > 1 && (
        <Card className="mb-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {grain === 'month' ? 'Month by month' : 'Week by week'}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                The same calculation run per {grain}. The total underneath blends these together,
                which hides whichever direction things are moving.
              </p>
            </div>
            <div className="ml-auto flex gap-1.5">
              {(['month', 'week'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGrain(g)}
                  className="rounded-lg border px-2.5 py-1 text-xs font-medium capitalize"
                  style={{
                    borderColor: grain === g ? 'var(--series-orange)' : 'var(--border-hairline)',
                    color: grain === g ? 'var(--text-primary)' : 'var(--text-secondary)',
                    background:
                      grain === g
                        ? 'color-mix(in srgb, var(--series-orange) 12%, transparent)'
                        : 'transparent',
                  }}
                >
                  By {g}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                  <th className="py-2 pr-4 font-semibold">{grain === 'month' ? 'Month' : 'Week'}</th>
                  <th className="py-2 pr-4 text-right font-semibold">COD collected</th>
                  <th className="py-2 pr-4 text-right font-semibold">J&amp;T</th>
                  <th className="py-2 pr-4 text-right font-semibold">Product</th>
                  <th className="py-2 pr-4 text-right font-semibold">Ads</th>
                  <th className="py-2 pr-4 text-right font-semibold">Running</th>
                  <th className="py-2 pr-4 text-right font-semibold">Profit</th>
                  <th className="py-2 pr-4 text-right font-semibold">Margin</th>
                  <th className="py-2 text-right font-semibold">ROAS</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((m) => (
                  <tr key={m.key} className="border-b last:border-0" style={{ borderColor: 'var(--border-hairline)' }}>
                    <td className="whitespace-nowrap py-2 pr-4 font-medium" style={{ color: 'var(--text-primary)' }}>
                      {m.label}
                      <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                        {m.days}d
                      </span>
                      {(m.dispatchSkewed || m.adsMissing) && (
                        <span
                          className="ml-1.5 text-xs font-semibold"
                          style={{ color: 'var(--status-warning-ink)' }}
                          title={
                            m.adsMissing
                              ? `Only ${(m.adShare * 100).toFixed(0)}% of the usual advertising is recorded for this period, so the margin and ROAS beside it would be fiction.`
                              : `Freight in this period is ${m.dispatchSkew.toFixed(1)}x its usual share of COD. Parcels were shipped here whose money arrives later, so the margin is a timing difference, not a result.`
                          }
                        >
                          {m.adsMissing ? 'ads not in' : 'still landing'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-primary)' }}>{peso(m.revenue)}</td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>{peso(-m.courier)}</td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>
                      {peso(-m.cogs)}
                      {!m.hasParcels && <span className="ml-1 text-xs" style={{ color: 'var(--status-warning-ink)' }}>est</span>}
                    </td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: m.adsIncomplete ? 'var(--status-critical)' : 'var(--text-secondary)' }}>
                      {peso(-m.adSpend)}
                      {m.adsIncomplete && (
                        <span className="ml-1 text-xs" title="Ad spend is not fully read for this period, so this is a floor and the profit beside it is a ceiling.">partial</span>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>{peso(-m.operating)}</td>
                    <td
                      className="py-2 pr-4 text-right tabular font-semibold"
                      style={{ color: m.dispatchSkewed || m.adsMissing ? 'var(--text-muted)' : m.profit > 0 ? 'var(--status-good-ink)' : 'var(--status-critical)' }}
                    >
                      {peso(m.profit)}
                    </td>
                    <td className="py-2 pr-4 text-right tabular" style={{ color: m.dispatchSkewed || m.adsMissing || m.adsIncomplete ? 'var(--text-muted)' : m.profit > 0 ? 'var(--status-good-ink)' : 'var(--status-critical)' }}>
                      {m.dispatchSkewed || m.adsMissing ? '—' : m.adsIncomplete ? `≤ ${formatPercent(m.margin)}` : formatPercent(m.margin)}
                    </td>
                    <td className="py-2 text-right tabular font-medium" style={{ color: m.roas >= 1.9 ? 'var(--status-good-ink)' : 'var(--status-critical)' }}>
                      {m.dispatchSkewed || m.adsMissing ? '—' : m.roas > 0 ? `${m.adsIncomplete ? '≤ ' : ''}${m.roas.toFixed(2)}x` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {turned && latest && (
            <p className="mt-3 rounded-lg p-3 text-sm" style={{ background: 'color-mix(in srgb, var(--status-good-ink) 10%, transparent)', color: 'var(--text-primary)' }}>
              <strong>It turned.</strong> {months[months.length - 2].label} lost{' '}
              {peso(Math.abs(months[months.length - 2].profit))} at {months[months.length - 2].roas.toFixed(2)}x —
              ads were costing more than customers were paying. {latest.label} made{' '}
              {peso(latest.profit)} at {latest.roas.toFixed(2)}x. The blended total below still shows
              the loss, because it averages the two.
            </p>
          )}

          {periods.some((x) => x.adsMissing) && (
            <p
              className="mt-3 rounded-lg p-3 text-sm"
              style={{ background: 'color-mix(in srgb, var(--status-critical) 12%, transparent)', color: 'var(--text-primary)' }}
            >
              <strong>A period marked “ads not in” shows no margin because the margin would be fiction.</strong>{' '}
              {periods.filter((x) => x.adsMissing).map((x) => x.label).join(' and ')} {periods.filter((x) => x.adsMissing).length === 1 ? 'has' : 'have'} only{' '}
              {periods.filter((x) => x.adsMissing).map((x) => `${(x.adShare * 100).toFixed(0)}%`).join(' and ')}{' '}
              of the advertising a period that size normally carries. Advertising is 55% of every peso
              this business takes, so real COD divided by ad spend nobody has loaded yet produces a
              spectacular margin and a ROAS in the tens. That figure would tell you to spend more,
              which is the opposite of what it means. Load the card statements and it becomes a
              number again.
            </p>
          )}

          {periods.some((x) => x.dispatchSkewed) && (
            <p
              className="mt-3 rounded-lg p-3 text-sm"
              style={{ background: 'color-mix(in srgb, var(--status-warning) 14%, transparent)', color: 'var(--text-primary)' }}
            >
              <strong>A period marked “still landing” has no margin yet, and the dash is deliberate.</strong>{' '}
              Freight is billed the day a parcel leaves; its money arrives when the parcel is
              delivered, a median of two days later and up to six. Over a full month the two line
              up. In{' '}
              {periods.filter((x) => x.dispatchSkewed).map((x) => x.label).join(' and ')}{' '}
              they do not: freight runs{' '}
              {periods.filter((x) => x.dispatchSkewed).map((x) => `${x.dispatchSkew.toFixed(1)}x`).join(' and ')}{' '}
              its usual share of collections, because parcels were shipped whose COD has not come
              back yet. The loss shown is a calendar artefact, not a result, so the margin and ROAS
              are withheld rather than printed as something to act on. They fill in as the money
              lands.
            </p>
          )}

          {periods.some((x) => x.adsIncomplete) && (
            <p
              className="mt-3 rounded-lg p-3 text-sm"
              style={{ background: 'color-mix(in srgb, var(--status-critical) 12%, transparent)', color: 'var(--text-primary)' }}
            >
              <strong>Periods marked “partial” are not finished figures.</strong> Their revenue
              runs to the end of the period; their advertising does not come entirely from
              statements.{' '}
              {UNREAD_AD_CARDS.length > 0 ? (
                <>
                  {UNREAD_AD_CARDS.map((c) => c.label).join(' and ')}{' '}
                  {UNREAD_AD_CARDS.length === 1 ? 'has' : 'have'} never been read, which is what
                  holds the fully-verified date at {AD_COMPLETE_THROUGH}.
                </>
              ) : (
                <>
                  Every card now has a statement behind it. What holds the fully-verified date at{' '}
                  {AD_COMPLETE_THROUGH} is simply the card read least far —{' '}
                  {laggards.join(' and ')} — not a card nobody has opened.
                </>
              )}
              {accrualCover && (
                <>
                  {' '}Two things follow from that, and they are not the same thing. Across{' '}
                  <strong>{accrualCover}</strong> a Meta export measures spend on every ad account
                  at once, so what is unknown there is which card paid, not how much was spent —
                  those days are close to right. Outside it, an unread card is spending nobody has
                  measured at all.
                </>
              )}{' '}
              So the ad column is a floor and the profit, margin and ROAS beside it are ceilings. A
              period in this state always looks like your best one. It is not — it is the one whose
              bills have not arrived.
            </p>
          )}

          {crossed && (
            <p
              className="mt-3 rounded-lg p-3 text-sm"
              style={{
                background: 'color-mix(in srgb, var(--series-orange) 10%, transparent)',
                color: 'var(--text-primary)',
              }}
            >
              <strong>The line was crossed in {crossed.label}.</strong> That is the first{' '}
              {grain} that kept money, at {crossed.roas.toFixed(2)}x. Every {grain} before it
              bought customers for more than they paid. Nothing about the product changed on that
              date — the cost of finding a buyer did.
            </p>
          )}

          <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
            A {grain} is cut on the statement&rsquo;s closing date, so a statement spanning a
            boundary lands in one {grain} only and no revenue is counted twice.{' '}
            {grain === 'week'
              ? 'Weeks run Monday to Sunday, and the first and last may be part weeks — the day count beside each label says how much it actually covers. '
              : ''}
            &ldquo;est&rdquo; marks a {grain} with no parcel export behind it, where bottles are
            inferred from revenue rather than counted.
          </p>
        </Card>
      )}

      {/* The verdict. This is the page's whole reason for existing. */}
      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              <Verdict size={13} /> Operating profit · {p.days} days
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-4xl font-semibold tabular" style={{ color: verdictColor }}>
                {peso(p.profit)}
              </span>
              <span className="text-sm font-medium" style={{ color: verdictColor }}>
                {profitable ? 'profitable' : 'losing money'}
              </span>
            </div>
            <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {formatPercent(p.margin)} of the {peso(p.revenue)} your customers paid
              {p.hasParcels && ` · ${peso(p.profitPerDelivered)} per delivered parcel`}
            </div>
          </div>

          <div className="h-12 w-px" style={{ background: 'var(--border-hairline)' }} />

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              ROAS
            </div>
            <div className="mt-1 text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
              {p.roas.toFixed(2)}x
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              break-even is {p.breakEvenRoas.toFixed(2)}x
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Ad headroom
            </div>
            <div className="mt-1 text-2xl font-semibold tabular" style={{ color: p.adHeadroom > 0 ? 'var(--status-good-ink)' : 'var(--status-critical)' }}>
              {peso(p.adHeadroom)}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              ads could reach {peso(p.adCeiling)} before zero
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* The statement itself. */}
        <Card title="The statement">
          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="pb-1">
              <Row label="COD collected from customers" amount={p.revenue} bold />
            </div>
            <div className="py-1">
              <Row label="Shipping" amount={p.shipping} negative />
              <Row label="COD commission 2.75%" amount={p.commission} negative />
              <Row label="VAT on commission" amount={p.vat} negative />
              <Row label="RTS fees" amount={p.rtsFee} note={p.hasParcels ? `${formatNumber(p.returned)} returns` : undefined} negative />
              <Row label="Net remitted to your bank" amount={p.netRemitted} bold />
            </div>
            <div className="py-1">
              <Row
                label="Cost of goods sold"
                amount={p.cogs}
                note={`${formatNumber(p.units)} bottles at ${peso(p.unitCost)}${p.unitsEstimated ? ', estimated' : ''}`}
                negative
              />
            </div>
            <div className="py-1">
              {/* Split, because the two halves are not equally certain. One is
                money that left a bank; the other is spend Meta reports with no
                statement behind it yet. Shown as one line they would be taken
                for the same thing. */}
            <Row
              label="Meta ad spend — billed to a card"
              amount={p.adSpend - accrued}
              note={`${formatNumber(charges.length)} card charges`}
              negative
            />
            {accrued > 0 && (
              <Row
                label="Meta ad spend — spent, not yet billed"
                amount={accrued}
                note="estimated from Ads Manager; no statement for it yet"
                negative
              />
            )}
            </div>
            <div className="py-1">
              {p.operating.map((e) => (
                <Row key={e.key} label={e.label} amount={e.amount} note={e.quantityLabel} negative />
              ))}
            </div>
            <div className="pt-2">
              <Row label="Operating profit" amount={p.profit} bold />
            </div>
          </div>
        </Card>

        {/* Where the money goes, largest first — the biggest lever is the top row. */}
        <Card title="Where every peso of revenue goes" description="Largest cost first. The top row is your biggest lever.">
          <div className="flex flex-col gap-3">
            {stack.map((l) => (
              <div key={l.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: l.color }} />
                    {l.label}
                  </span>
                  <span className="shrink-0 text-sm tabular" style={{ color: 'var(--text-secondary)' }}>
                    {peso(l.amount)} · {formatPercent(l.share)}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-sm" style={{ background: 'var(--border-hairline)' }}>
                  <div
                    className="h-full rounded-sm"
                    style={{ width: `${stackTotal > 0 ? (l.amount / stackTotal) * 100 : 0}%`, background: l.color }}
                  />
                </div>
                <div className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {l.note}
                </div>
              </div>
            ))}
            <div className="mt-1 border-t pt-2 text-sm" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}>
              Kept as profit: <strong style={{ color: verdictColor }}>{formatPercent(p.margin)}</strong>
            </div>
          </div>
        </Card>

        {/* Returns, which cost more than the fee line suggests. Needs the parcel
            export: the statements bill RTS fees but never say how many parcels
            came back, so without it the rate has no denominator. */}
        {p.hasParcels ? (
        <Card title="What returns really cost">
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
            <div>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                RTS rate
              </div>
              <div
                className="text-2xl font-semibold tabular"
                style={{ color: p.rtsRate <= 0.08 ? 'var(--status-good-ink)' : p.rtsRate <= 0.15 ? 'var(--status-warning-ink)' : 'var(--status-critical)' }}
              >
                {formatPercent(p.rtsRate)}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {formatNumber(p.returned)} of {formatNumber(p.delivered + p.returned)} settled
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                RTS fees billed
              </div>
              <div className="text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                {peso(p.rtsFee)}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                50% of each parcel's freight
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                True drag
              </div>
              <div className="text-2xl font-semibold tabular" style={{ color: 'var(--status-warning-ink)' }}>
                {peso(p.returnDrag)}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                fees plus wasted outbound shipping
              </div>
            </div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Undo2 size={13} className="mt-0.5 shrink-0" />
            The bottles come back and go on the shelf, so a return costs you no product — but you
            already paid to ship it out and collected nothing. That is why the drag is larger than
            the fee line.
          </p>
        </Card>
        ) : (
        <Card title="What returns really cost">
          <p className="py-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            J&amp;T billed {peso(p.rtsFee)} of RTS fees this period, but the statements never say how
            many parcels came back. Import a <strong>My Waybill</strong> export on <strong>Import</strong>{' '}
            or <strong>Products</strong> and the return rate, its true drag and the per-parcel
            figures appear here.
          </p>
        </Card>
        )}

        {/* The line that decides whether to keep scaling. */}
        {p.hasParcels && (
        <Card title="The line you must not cross">
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
            <div>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Ad cost per delivered parcel
              </div>
              <div className="text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                {peso(p.adPerDelivered)}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Break-even per delivered parcel
              </div>
              <div className="text-2xl font-semibold tabular" style={{ color: 'var(--status-warning-ink)' }}>
                {peso(p.delivered > 0 ? Math.round(p.adCeiling / p.delivered) : 0)}
              </div>
            </div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Target size={13} className="mt-0.5 shrink-0" />
            Scale while your ad cost per delivered parcel stays under the break-even figure. When
            the two meet, every extra peso of ad spend buys revenue that exactly pays for itself and
            nothing more.
          </p>
        </Card>
        )}
      </div>

      {accrued > 0 && (
        <Card
          title="Advertising counted here that no statement has billed yet"
          description="Why one line of the statement above is an estimate, and what will replace it."
          className="mt-4"
        >
          {ACCRUED_AD_SPEND.map((a) => (
            <div key={`${a.source}-${a.from}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {a.source}, {a.from} to {a.to}
                </span>
                <span className="text-base font-semibold tabular" style={{ color: 'var(--series-orange)' }}>
                  {peso(a.amount)}
                </span>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>{a.basis}</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>Replaced by: {a.supersededBy}</p>
            </div>
          ))}
          <p className="mt-3 border-t pt-3 text-xs" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
            Left out, this made October read PHP95,977 of profit instead of PHP56,613. It is counted because the
            question these pages answer is what the period COST, not what has cleared a bank — and it is kept on its
            own line so it is never mistaken for a charge anyone can point at.
          </p>
        </Card>
      )}

      {/* What a bottle costs to make. The only P&L input that comes from purchase
          prices rather than a statement, so it is shown itemised rather than as a
          single number the reader has to trust. */}
      <Card
        title="What one bottle costs to make"
        description="Built from your purchase prices. Capsules are bought in bulk, so the cost in a bottle is the bulk price scaled to the capsules that actually go in it — not the bulk price itself."
        className="mt-4"
      >
        <div className="grid gap-6 md:grid-cols-2">
          {BOTTLE_COSTS.map((b) => (
            <div key={b.sku}>
              <div className="flex items-baseline justify-between gap-3 border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
                <span className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  <FlaskConical size={14} style={{ color: 'var(--text-muted)' }} />
                  {b.sku}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {b.capsuleSource}
                </span>
              </div>

              <div className="mt-1">
                {b.lines.map((l) => (
                  <div key={l.label} className="flex items-baseline justify-between gap-4 py-1">
                    <div className="min-w-0">
                      <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {l.label}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {l.detail}
                      </div>
                    </div>
                    <span className="shrink-0 text-sm tabular" style={{ color: 'var(--text-secondary)' }}>
                      {peso(l.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-1 border-t pt-2" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Cost to make one bottle
                  </span>
                  <span className="text-base font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                    {peso(b.total)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 pt-1">
                  <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Sells for {peso(b.price)} COD
                  </span>
                  <span className="text-sm font-medium tabular" style={{ color: 'var(--status-good-ink)' }}>
                    {peso(b.grossProfit)} gross · {formatPercent(b.grossMargin)}
                  </span>
                </div>
                {/* Said rather than implied: two of these builds were given as
                    matching a third, not priced from their own receipts. The
                    total is as stated; the split is carried across. */}
                {b.statedAs && (
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Given as the same build as {b.statedAs} — same capsule cost, bottle, seal, wrap and sticker.
                    Not priced separately, so a change to any one line here would need {b.statedAs}'s figures changed too.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>
            A gross margin above 90% is not the same as profit. It only says the
            product is cheap to make — shipping, the COD service fee and the
            advertising that found the buyer all come out of what is left, and
            together they are far larger than the bottle. The next card follows one
            bottle all the way down.
          </span>
        </p>
      </Card>

      {/* The same money, followed from the customer's payment to what you keep.
          This is the cost stack expressed per bottle, which is the unit the
          business is actually run in. */}
      <Card
        title="Where one bottle&rsquo;s money actually goes"
        description={`Averaged across the ${formatNumber(p.units)} bottles this period billed for.`}
        className="mt-4"
      >
        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="pb-1">
            <Row label="What the customer paid" amount={p.perBottle.revenue} bold />
          </div>
          <div className="py-1">
            <Row label="Making the bottle" amount={p.perBottle.product} note="capsules, bottle, seal, wrap, label" negative />
            <Row label="Shipping it" amount={p.perBottle.shipping} note="paid whether or not it lands" negative />
            <Row label="COD service fee" amount={p.perBottle.codService} note="commission, VAT and RTS fees" negative />
            <Row label="Advertising to find the buyer" amount={p.perBottle.ads} note="the largest single cost" negative />
            <Row label="Running the business" amount={p.perBottle.operating} note="support, fulfilment, electricity and food" negative />
          </div>
          <div className="pt-2">
            <Row label="You keep" amount={p.perBottle.profit} bold />
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>
            {p.hasParcels ? (
              <>
                Revenue per bottle sits under the {peso(BOTTLE_COSTS[0].price)} sticker price because
                multi-bottle orders are discounted &mdash; two bottles go out at {peso(59900)}, not{' '}
                {peso(79800)}.
              </>
            ) : (
              <>
                Without a parcel export the bottle count is inferred from revenue at{' '}
                {peso(BOTTLE_COSTS[0].price)} each, so this row simply returns the sticker price.
                Import <strong>My Waybill</strong> and it becomes a real average &mdash; lower than
                the sticker, because multi-bottle orders are discounted.
              </>
            )}
          </span>
        </p>
      </Card>

      {/* The question a P&L cannot answer: what happens if I sell one more?
          Total profit grades the period that has already happened. Contribution
          per bottle is the only figure that says whether pushing is worth it. */}
      {u && u.contribution > 0 && (
        <Card
          title="What one more bottle is worth"
          description="Costs split by what causes them — the sale, or the calendar. Only the first kind grows when you sell more."
          className="mt-4"
        >
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="pb-1">
                  <Row label="Customer pays" amount={u.revenuePerBottle} bold />
                </div>
                <div className="py-1">
                  {u.variable.map((v) => (
                    <Row key={v.label} label={v.label} amount={v.amount} negative />
                  ))}
                </div>
                <div className="pt-2">
                  <Row label="Contribution per bottle" amount={u.contribution} bold />
                </div>
              </div>
              <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                Once the month&rsquo;s fixed costs are covered, this whole amount is profit.
              </p>
            </div>

            <div>
              <div className="rounded-lg p-4" style={{ background: 'color-mix(in srgb, var(--series-yellow) 10%, transparent)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  <Gauge size={13} /> Break-even
                </div>
                <div className="mt-1 text-3xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                  {formatNumber(u.breakEvenBottles)} <span className="text-base font-normal">bottles</span>
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {u.breakEvenPerDay.toFixed(1)} a day pays the {peso(u.fixedForPeriod)} of support,
                  electricity and food
                </div>
                <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="text-sm" style={{ color: 'var(--text-primary)' }}>
                    You sold <strong>{formatNumber(u.actualBottles)}</strong> ({u.actualPerDay.toFixed(1)} a day)
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {formatNumber(u.earningBottles)} bottles above break-even &times; {peso(u.contribution)} ={' '}
                    {peso(u.earningBottles * u.contribution)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="mb-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              What it would take to earn more
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                    <th className="py-2 pr-4 font-semibold">Profit over {p.days} days</th>
                    <th className="py-2 pr-4 text-right font-semibold">Bottles needed</th>
                    <th className="py-2 pr-4 text-right font-semibold">Per day</th>
                    <th className="py-2 text-right font-semibold">vs today</th>
                  </tr>
                </thead>
                <tbody>
                  {[3000000, 5000000, 10000000].map((t) => {
                    const need = bottlesForProfit(u, t)
                    if (need == null) return null
                    const lift = need / u.actualBottles - 1
                    return (
                      <tr key={t} className="border-b last:border-0" style={{ borderColor: 'var(--border-hairline)' }}>
                        <td className="py-2 pr-4 font-medium tabular" style={{ color: 'var(--text-primary)' }}>{peso(t)}</td>
                        <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-primary)' }}>{formatNumber(need)}</td>
                        <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>{(need / p.days).toFixed(0)}</td>
                        <td className="py-2 text-right tabular" style={{ color: lift > 0 ? 'var(--status-warning-ink)' : 'var(--status-good-ink)' }}>
                          {lift > 0 ? '+' : ''}{formatPercent(lift)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* The price lever, quantified. Volume is the assumption, and it is named. */}
          {(() => {
            const raised = atPrice(u, 44900, BOTTLE_COSTS[0].price)
            const gain = raised.profit - u.earningBottles * u.contribution
            return (
              <div className="mt-5 rounded-lg border p-4" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  <ArrowUpRight size={15} style={{ color: 'var(--status-good-ink)' }} />
                  The cheapest lever you have: price
                </div>
                <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Selling at {peso(raised.price)} instead of {peso(BOTTLE_COSTS[0].price)} lifts contribution
                  from {peso(u.contribution)} to {peso(raised.contribution)} a bottle &mdash; only 3.08% of
                  the increase goes back to J&amp;T as commission and VAT, and no other cost moves. Break-even
                  falls from {formatNumber(u.breakEvenBottles)} bottles to {formatNumber(raised.breakEvenBottles)}.
                  At the same {formatNumber(u.actualBottles)} bottles that is{' '}
                  <strong style={{ color: 'var(--status-good-ink)' }}>{peso(raised.profit)}</strong> instead of{' '}
                  {peso(u.earningBottles * u.contribution)} &mdash; {peso(gain)} more for no extra ad spend,
                  no extra shipping and no extra work.
                </p>
                <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  The assumption is that volume holds. That is the thing to test, and it is cheap to
                  test: run the new price on one campaign and compare orders per peso of ad spend.
                </p>
              </div>
            )
          })()}
        </Card>
      )}

      {/* Operating costs. Separated by how they scale, because that is what decides
          whether growth helps or hurts. */}
      <Card
        title="What it costs to run the business"
        description="Costs nobody invoices you for, split by how they behave when sales change."
        className="mt-4"
      >
        <OperatingExpenseEditor charges={p.operating} />

        <div className="mt-3 flex items-baseline justify-between gap-4 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Total for these {p.days} days
          </span>
          <span className="text-base font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
            {peso(p.operatingTotal)}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-10 gap-y-3 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Fixed cost, every day
            </div>
            <div className="text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
              {peso(fixedCostPerDay(expenses, p.to))}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              owed before you sell a single bottle, at this period&rsquo;s rates
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Bottles a day to cover it
            </div>
            <div className="text-2xl font-semibold tabular" style={{ color: 'var(--status-warning-ink)' }}>
              {u ? Math.ceil(u.breakEvenPerDay) : '—'}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              at this period&rsquo;s margin per bottle
            </div>
          </div>
        </div>

        <p className="mt-3 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <Building2 size={13} className="mt-0.5 shrink-0" />
          <span>
            Fulfilment is charged on every bottle <strong>packed</strong>, not every bottle paid
            for &mdash; a parcel that came back was picked and packed exactly like one that landed.
            {p.fulfilmentUnderstated
              ? ' Returns cannot be counted without a parcel export, so this figure is currently low.'
              : ''}{' '}
            The fixed costs are the ones to watch: they do not fall when sales do, so a quiet week
            hurts more than the drop in orders suggests.
          </span>
        </p>
      </Card>

      {/* The boundary of what these figures can see now lives on Expenses, built
          from the live cost rows. The old block here was hardcoded and had gone
          stale — it still claimed 34 statements against 56, and CSR rates that
          were retired — so it is removed rather than left to mislead. */}
      <Card className="mt-4">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Every cost above, where each one came from, what is deliberately not charged, and
          anything the app cannot see:{' '}
          <Link to="/expenses" style={{ color: 'var(--series-orange)' }}>Expenses</Link>.
        </p>
      </Card>

      {/* Where the ad figure comes from — now a statement like everything else. */}
      <Card title="How the ad figure was built" className="mt-4">
        <p className="mb-3 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>
          Taken from the bank and card statements that paid it, not from Meta&rsquo;s receipts. The
          receipts understated August by ₱137,060 — they are issued per payment attempt and only
          some were uploaded, so they were never a spend record. Two streams run in parallel and are
          both counted: the <strong>GoTyme</strong> card ...9509 and the <strong>RCBC</strong> card.
          Checked for double counting on date and amount — no collisions. Instalment conversions on
          the RCBC card and their reversals are excluded, because converting a charge to instalments
          does not spend the money again.
          </span>
        </p>
        <div className="mb-3 flex flex-wrap gap-x-8 gap-y-2">
          {(['GOTYME', 'RCBC'] as const).map((src) => (
            <div key={src}>
              <div className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                {src === 'GOTYME' ? 'GoTyme card …9509' : 'RCBC card'}
              </div>
              <div className="text-lg font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                {peso(adBySource[src])}
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                <th className="py-2 pr-4 font-semibold">Charged</th>
                <th className="py-2 pr-4 font-semibold">Card</th>
                <th className="py-2 pr-4 text-right font-semibold">Amount</th>
                
              </tr>
            </thead>
            <tbody>
              {charges.map((c) => (
                <tr key={`${c.chargedOn}-${c.amount}-${c.source}`} className="border-b last:border-0" style={{ borderColor: 'var(--border-hairline)' }}>
                  <td className="py-1.5 pr-4 tabular" style={{ color: 'var(--text-primary)' }}>{c.chargedOn}</td>
                  <td className="py-1.5 pr-4" style={{ color: 'var(--text-secondary)' }}>{c.source}</td>
                  <td className="py-1.5 pr-4 text-right tabular" style={{ color: 'var(--text-primary)' }}>{peso(c.amount)}</td>
                  
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="py-2 text-sm font-semibold" colSpan={2} style={{ color: 'var(--text-primary)' }}>
                  In this period
                </td>
                <td className="py-2 pr-4 text-right text-sm font-semibold tabular" style={{ color: 'var(--text-primary)' }}>
                  {peso(p.adSpend)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {p.adCoverageShort && (
        <p className="mt-4 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <AlertTriangle size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--status-critical)' }} />
          <span>
            <strong>This profit is overstated.</strong> Ad statements only cover to{' '}
            {p.adCoverageTo}, but the statements run to {p.to} — so the advertising for the last
            stretch is missing while all the revenue for it is counted. Every other line grows with
            the statements and this one stops, which flatters the margin. Send the Meta receipts
            charged after {p.adCoverageTo} and the figure corrects itself.
          </span>
        </p>
      )}

      {p.unitsEstimated && (
        <p className="mt-4 flex items-start gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <AlertTriangle size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--status-warning-ink)' }} />
          <span>
            <strong>Bottle count is an estimate.</strong> Your parcel export covers slightly fewer
            parcels than the statements bill for, because parcels dispatched before the export starts
            were still delivered inside these periods. The bottle count was scaled up in proportion
            to revenue so the product cost matches the revenue it is charged against. Re-export My
            Waybill from an earlier start date to replace the estimate with a count.
          </span>
        </p>
      )}
    </div>
  )
}
