// Which product each parcel carried, taken from the POS exports.
//
// The J&T export is one file for everything, and its only product clue is the
// item text the shipper typed — abbreviated, quantity-prefixed, and sometimes
// filed under the wrong product entirely. Alias matching handles it well, but
// it is inference. A POS export covers exactly one product, so every tracking
// number in it is KNOWN, and that is what these pins record.
//
// 890 tracking numbers came from four exports: TESTOMAXX 325, EYE CARE 377,
// ALMUTRIA 91, GOLDEN EAR 96. Checked against the parcel export before being
// written down — 889 of 890 match a known waybill, and exactly one parcel
// disagreed with its file: JT0024536854197 sat in the EYE CARE export, but its
// own POS product text and J&T's item text both say TESTOMAXX, so it is pinned
// as TESTOMAXX. A pin is only better than a guess when it is checked.
//
// 70 BELLY SLIM PLUS waybills were added later and COULD NOT be checked that
// way: every one of them was newer than the parcel export, which stopped on
// 2 November, so none appeared in it yet. They were pinned on the POS export's
// word alone, flagged as the weaker claim, and the next parcel export was
// named as the thing that would confirm them. IT DID.
//
// 15 DECEMBER 2026: orders_47 to orders_51, one product each, 1,118 rows
// carrying 1,106 distinct tracking numbers. Checked against the 4,494-parcel
// export before a single pin was written:
//
//   1,105 of 1,106 match a known waybill. The one that does not is
//   JT0029066241953, status "Pending shipment" - a waybill printed for a
//   PHP399 Testomaxx order never handed to J&T. Correctly absent from the
//   courier's export rather than missing from it, and worth chasing as an
//   operational item rather than a data one.
//
//   NO WAYBILL APPEARS IN TWO POS FILES, so nothing needed a tie-break.
//
//   398 waybills were ALREADY PINNED and all 398 AGREE. Zero conflicts. That
//   is the alias matching in products.ts independently validated on a sample
//   of 398, having previously been tested only by the single disagreement it
//   produced. 708 pins are new.
//
// Pins go 3,692 to 4,400: 97.8% of all parcels now carry a product and 98.6%
// of December's. Per-product profit stops being an inference from item text
// for all but 97 parcels.
//
// WHAT THE PINS THEN SHOWED, AND IT IS NOT WHAT THE AD SPEND ASSUMES.
// Comparing products WITHIN a month, never across them:
//
//   RTS by dispatch cohort    Nov     Dec
//     BELLY SLIM PLUS         3.1%    0.0%
//     EYE CARE                6.6%   13.4%
//     GOLDEN EAR              9.1%   14.6%
//     TESTOMAXX               9.9%    6.6%
//     ALMUTRIA               10.0%    3.1%
//
// Over fully settled cohorts to 30 November, contribution per settled parcel
// after freight and goods is PHP336.78 for BELLY SLIM PLUS against PHP280.68
// for TESTOMAXX - PHP56 a parcel, 20%, almost all of it the return rate.
// Belly Slim is the SMALLEST line by volume: 271 parcels dispatched all time
// against Testomaxx's 1,994.

import raw from '../../data/jntPosProducts.json'

export interface PosPinSeedResult {
  added: number
  skipped: number
}

/**
 * Loads the pins, once. Only ever ADDS a waybill with no pin already.
 *
 * A pin the user set by hand, or imported from a newer POS export, is a
 * deliberate correction and outranks this snapshot. Overwriting it would undo
 * their work silently, which is the one thing a seed must never do.
 */
export async function seedPosProductPins(): Promise<PosPinSeedResult> {
  const { jntVipDb } = await import('./db')
  const pairs = raw as [string, string][]
  const known = new Set((await jntVipDb.parcelProducts.toArray()).map((r) => r.awb))
  const missing = pairs.filter(([awb]) => !known.has(awb))
  if (missing.length > 0) {
    const now = new Date().toISOString()
    await jntVipDb.parcelProducts.bulkAdd(
      missing.map(([awb, product]) => ({ awb, product, source: 'POS' as const, updatedAt: now })),
    )
  }
  return { added: missing.length, skipped: pairs.length - missing.length }
}
