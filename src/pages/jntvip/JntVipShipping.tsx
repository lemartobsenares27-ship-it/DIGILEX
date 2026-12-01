// What shipping costs, and what the 14 November rate cut has been worth.
//
// The owner asked to "see the difference since starting november 16". The date
// is the 14th — 13 November is the last day of the old card — and the
// difference is smaller than it feels, for a reason this page exists to make
// visible: the rate fell on Visayas, Mindanao and the remote islands and did
// not move at all on Luzon, which is where six parcels in ten go.

import { useMemo } from 'react'
import { Truck, TrendingDown, AlertTriangle } from 'lucide-react'
import Card from '../../components/Card'
import PageHeader from '../../components/PageHeader'
import { useLiveTable } from '../../hooks/useLiveTable'
import { jntVipDb } from '../../lib/jntvip/db'
import type { JntVipParcelRow } from '../../lib/jntvip/types'
import { shippingRateCard, annualisedSaving, SHIPPING_RATE_CHANGE_ON } from '../../lib/jntvip/shippingRates'

const peso = (c: number) =>
  (c < 0 ? '-₱' : '₱') + (Math.abs(c) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const zoneName = (oldRate: number) =>
  oldRate === 6000 ? 'Luzon and near provinces' :
  oldRate === 9000 ? 'Visayas' :
  oldRate === 9500 ? 'Mindanao' :
  oldRate === 11000 ? 'Remote islands' : `₱${(oldRate / 100).toFixed(0)} zone`

export default function JntVipShipping() {
  const parcels = (useLiveTable(jntVipDb.parcels) as JntVipParcelRow[]) ?? []

  const card = useMemo(
    () => shippingRateCard(parcels.map((p) => ({ shipDate: p.shipDate, province: p.province, freight: p.freight }))),
    [parcels],
  )

  const days = useMemo(() => {
    const dates = parcels.map((p) => p.shipDate).filter((d): d is string => !!d && d >= SHIPPING_RATE_CHANGE_ON).sort()
    if (dates.length === 0) return 0
    return Math.round((Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86400000) + 1
  }, [parcels])

  if (parcels.length === 0) {
    return (
      <div>
        <PageHeader title="Shipping rates" description="Load a parcel export and this fills in." />
      </div>
    )
  }

  // A zone whose RATE went up — not merely one that cost more. The Luzon zone
  // is billed ₱60 and still came out ₱138 dearer, because a handful of parcels
  // carry a surcharge above their zone rate. That is worth a sentence, not an
  // alarm, and lumping it in with a real price rise buried the one province
  // where the price actually went up.
  const rises = card.zones.filter((z) => z.newRate > z.oldRate)
  const surcharged = card.zones.filter((z) => z.newRate === z.oldRate && z.saved < 0)

  return (
    <div>
      <PageHeader
        title="Shipping rates"
        description={`J&T changed its rate card on ${card.changeOn}. This is what it has been worth, measured against what each province was actually billed before that day.`}
      />

      <Card className="mb-4">
        <div className="flex flex-wrap items-baseline gap-x-10 gap-y-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              <TrendingDown size={13} /> Saved since {card.changeOn}
            </div>
            <div className="mt-1 text-4xl font-bold tabular" style={{ color: card.saved >= 0 ? 'var(--status-good-ink)' : 'var(--status-critical-ink)' }}>
              {peso(card.saved)}
            </div>
            <div className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {(card.savedShare * 100).toFixed(1)}% off {peso(card.atOldRates)} · {peso(Math.round(card.saved / Math.max(card.parcelsSince, 1)))} a parcel
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Billed</div>
            <div className="mt-1 text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>{peso(card.billedSince)}</div>
            <div className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>on {card.parcelsSince.toLocaleString('en-PH')} parcels</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>At the old card</div>
            <div className="mt-1 text-2xl font-semibold tabular" style={{ color: 'var(--text-secondary)' }}>{peso(card.atOldRates)}</div>
            <div className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {days > 0 ? `${peso(annualisedSaving(card, days))} a year at this rate of shipping` : ''}
            </div>
          </div>
        </div>
      </Card>

      <Card className="mb-4">
        <div className="mb-3 flex items-center gap-2">
          <Truck size={16} style={{ color: 'var(--text-secondary)' }} />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>The rate card, before and after</h2>
        </div>
        <p className="mb-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Every rate here is what J&T actually billed, not a published price list — the modal
          freight per province either side of {card.changeOn}. A parcel is compared against the old
          rate for <strong>its own province</strong>, never an average, so a week that happens to
          ship further does not read as a price rise.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                <th className="py-2 pr-4 font-semibold">Zone</th>
                <th className="py-2 pr-4 text-right font-semibold">Was</th>
                <th className="py-2 pr-4 text-right font-semibold">Now</th>
                <th className="py-2 pr-4 text-right font-semibold">Per parcel</th>
                <th className="py-2 pr-4 text-right font-semibold">Parcels</th>
                <th className="py-2 text-right font-semibold">Saved</th>
              </tr>
            </thead>
            <tbody>
              {card.zones.map((z) => (
                <tr key={`${z.oldRate}:${z.newRate}`} className="border-b last:border-0" style={{ borderColor: 'var(--border-hairline)' }}>
                  <td className="py-2 pr-4" style={{ color: 'var(--text-primary)' }}>
                    <div className="font-medium">{zoneName(z.oldRate)}</div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {z.provinces.length} province{z.provinces.length === 1 ? '' : 's'} · {z.provinces.slice(0, 4).join(', ').toLowerCase()}
                      {z.provinces.length > 4 ? ` +${z.provinces.length - 4} more` : ''}
                    </div>
                  </td>
                  <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>{peso(z.oldRate)}</td>
                  <td className="py-2 pr-4 text-right tabular font-medium" style={{ color: 'var(--text-primary)' }}>{peso(z.newRate)}</td>
                  <td
                    className="py-2 pr-4 text-right tabular"
                    style={{ color: z.newRate < z.oldRate ? 'var(--status-good-ink)' : z.newRate > z.oldRate ? 'var(--status-critical-ink)' : 'var(--text-muted)' }}
                  >
                    {z.newRate === z.oldRate ? 'no change' : peso(z.newRate - z.oldRate)}
                  </td>
                  <td className="py-2 pr-4 text-right tabular" style={{ color: 'var(--text-secondary)' }}>{z.parcelsSince.toLocaleString('en-PH')}</td>
                  <td
                    className="py-2 text-right tabular font-medium"
                    style={{ color: z.saved > 0 ? 'var(--status-good-ink)' : z.saved < 0 ? 'var(--status-critical-ink)' : 'var(--text-muted)' }}
                  >
                    {peso(z.saved)}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2" style={{ borderColor: 'var(--border-hairline)' }}>
                <td className="py-2 pr-4 font-semibold" style={{ color: 'var(--text-primary)' }}>Total</td>
                <td colSpan={3} />
                <td className="py-2 pr-4 text-right tabular font-semibold" style={{ color: 'var(--text-primary)' }}>{card.parcelsSince.toLocaleString('en-PH')}</td>
                <td className="py-2 text-right tabular font-semibold" style={{ color: card.saved >= 0 ? 'var(--status-good-ink)' : 'var(--status-critical-ink)' }}>{peso(card.saved)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
          Luzon did not move. That is why a cut of 11–12% on three zones comes out at{' '}
          {(card.savedShare * 100).toFixed(1)}% overall: most of what you ship goes to the one zone
          whose price is the same as it was.
        </p>
      </Card>

      {rises.length > 0 && (
        <Card className="mb-4">
          <div className="mb-2 flex items-center gap-2">
            <AlertTriangle size={16} style={{ color: 'var(--status-warning-ink)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>Where it went up</h2>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Not every province got cheaper, and a rate cut announced as a cut is worth checking
            line by line.
          </p>
          <ul className="mt-2 space-y-1 text-sm" style={{ color: 'var(--text-primary)' }}>
            {rises.map((z) => (
              <li key={`${z.oldRate}:${z.newRate}`}>
                <strong>{z.provinces.join(', ').toLowerCase()}</strong> — {peso(z.oldRate)} → {peso(z.newRate)} on{' '}
                {z.parcelsSince} parcel{z.parcelsSince === 1 ? '' : 's'}, costing {peso(-z.saved)} more.
              </li>
            ))}
          </ul>
          {surcharged.length > 0 && (
            <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Separately, the {peso(surcharged[0].oldRate)} zone is unchanged but still came out{' '}
              {peso(-surcharged.reduce((t, z) => t + z.saved, 0))} dearer across{' '}
              {surcharged.reduce((t, z) => t + z.parcelsSince, 0).toLocaleString('en-PH')} parcels.
              That is a few individual parcels billed above their zone rate — a weight or an
              out-of-the-way address — not a change to the card.
            </p>
          )}
        </Card>
      )}

      {card.unknownProvinces.length > 0 && (
        <Card>
          <h2 className="mb-2 text-base font-semibold" style={{ color: 'var(--text-primary)' }}>Not comparable</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {card.unknownProvinces.length} province{card.unknownProvinces.length === 1 ? '' : 's'} shipped
            for the first time after {card.changeOn}, so there is no old rate to compare against and
            they are left out of the saving rather than guessed at:{' '}
            {card.unknownProvinces.join(', ').toLowerCase()}.
          </p>
        </Card>
      )}
    </div>
  )
}
