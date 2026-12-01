// What J&T charges to carry a parcel, and the day it got cheaper.
//
// The owner remembered a rate cut "starting november 14 or 15 not sure", and
// later as the 16th. The export settles it: 13 November is the last day of the
// old card and 14 November the first day of the new one, with no overlap in
// either direction. Worth pinning exactly, because a rate change dated two days
// late silently credits the old price to parcels that were already cheaper.
//
// RATES ARE NOT READ FROM A PRICE LIST — there isn't one. They are derived from
// what J&T actually billed, per province, either side of the change. That is
// the same principle the rest of this app runs on: the courier's own figures on
// their own parcels, not a number somebody typed. It also means a province that
// never shipped before the change has no "old rate" and is excluded from the
// comparison rather than guessed at.
//
// All amounts are integer centavos.

/** The day the new rate card took effect. 13 Nov is old, 14 Nov is new. */
export const SHIPPING_RATE_CHANGE_ON = '2026-11-14'

export interface ZoneRate {
  /** The modal receivable freight before the change. */
  oldRate: number
  /** The modal receivable freight from the change onward. */
  newRate: number
  provinces: string[]
  parcelsSince: number
  billedSince: number
  atOldRates: number
  saved: number
}

export interface ShippingRateCard {
  changeOn: string
  zones: ZoneRate[]
  /** Provinces with no parcels before the change, so no comparison is possible. */
  unknownProvinces: string[]
  parcelsSince: number
  billedSince: number
  atOldRates: number
  saved: number
  /** Saved as a share of what the old card would have cost. */
  savedShare: number
}

interface FreightParcel {
  shipDate: string | null
  province: string | null
  freight: number | null
}

/** The value that occurs most often — the rate, as opposed to its exceptions. */
function modal(values: number[]): number | null {
  if (values.length === 0) return null
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best = values[0]
  let bestN = 0
  for (const [v, n] of counts) if (n > bestN || (n === bestN && v < best)) { best = v; bestN = n }
  return best
}

/**
 * The rate card either side of the change, and what the cut has been worth.
 *
 * A parcel is compared against the OLD RATE FOR ITS OWN PROVINCE, never against
 * an average. Averaging would make the saving move with the destination mix: a
 * week that happened to ship more to Mindanao would look like a discount, and a
 * week of Luzon orders would look like a price rise. The mix changes weekly and
 * the rate card does not.
 */
export function shippingRateCard(
  parcels: FreightParcel[],
  changeOn: string = SHIPPING_RATE_CHANGE_ON,
): ShippingRateCard {
  const before = new Map<string, number[]>()
  const after = new Map<string, number[]>()
  for (const p of parcels) {
    if (!p.shipDate || !p.province || !p.freight) continue
    const bucket = p.shipDate < changeOn ? before : after
    const list = bucket.get(p.province) ?? []
    list.push(p.freight)
    bucket.set(p.province, list)
  }

  const oldRate = new Map<string, number>()
  for (const [province, list] of before) {
    const m = modal(list)
    if (m != null) oldRate.set(province, m)
  }

  const byPair = new Map<string, ZoneRate>()
  const unknown = new Set<string>()
  let parcelsSince = 0
  let billedSince = 0
  let atOldRates = 0

  for (const p of parcels) {
    if (!p.shipDate || !p.province || !p.freight) continue
    if (p.shipDate < changeOn) continue
    const was = oldRate.get(p.province)
    if (was == null) { unknown.add(p.province); continue }
    parcelsSince++
    billedSince += p.freight
    atOldRates += was

    const now = modal(after.get(p.province) ?? []) ?? p.freight
    const key = `${was}:${now}`
    let zone = byPair.get(key)
    if (!zone) {
      zone = { oldRate: was, newRate: now, provinces: [], parcelsSince: 0, billedSince: 0, atOldRates: 0, saved: 0 }
      byPair.set(key, zone)
    }
    if (!zone.provinces.includes(p.province)) zone.provinces.push(p.province)
    zone.parcelsSince++
    zone.billedSince += p.freight
    zone.atOldRates += was
    zone.saved = zone.atOldRates - zone.billedSince
  }

  for (const z of byPair.values()) z.provinces.sort()
  const zones = [...byPair.values()].sort((a, b) => b.saved - a.saved || b.parcelsSince - a.parcelsSince)
  const saved = atOldRates - billedSince
  return {
    changeOn,
    zones,
    unknownProvinces: [...unknown].sort(),
    parcelsSince,
    billedSince,
    atOldRates,
    saved,
    savedShare: atOldRates > 0 ? saved / atOldRates : 0,
  }
}

/**
 * What the cut is worth over a year at the current rate of shipping.
 *
 * Deliberately a simple run-rate on the days actually observed, not a forecast.
 * Shipping volume is the one thing on this dashboard that has grown every month,
 * so this is a floor if growth continues and an overstatement if it stops.
 */
export function annualisedSaving(card: ShippingRateCard, daysObserved: number): number {
  if (daysObserved <= 0) return 0
  return Math.round((card.saved / daysObserved) * 365)
}
