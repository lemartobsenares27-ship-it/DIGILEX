// When this bundle was built, and what data is baked into it.
//
// Every number in this app is compiled into the JavaScript. A browser serving
// a cached bundle therefore shows stale figures that reloading cannot fix: the
// IndexedDB seeds top up correctly from whatever the bundle knows, and an old
// bundle knows old things. That failure is invisible from the inside, which is
// exactly why it cost the owner several days of mistrusting correct work.
//
// So the page states its own age and its own data coverage. If the counts below
// do not match what was last loaded, the browser is holding an old bundle and
// needs a hard refresh — and now that can be seen rather than guessed.

import parcels from '../../data/jntParcels.json'
import { SEED_STATEMENTS } from './soaSeed'
import { AD_CHARGES } from './adSpend'

declare const __BUILD_STAMP__: string

/** ISO timestamp of the build, injected by Vite. */
export const BUILD_STAMP: string =
  typeof __BUILD_STAMP__ === 'string' ? __BUILD_STAMP__ : new Date().toISOString()

export interface DataStamp {
  builtAt: string
  parcels: number
  statements: number
  /** Last statement period covered. */
  statementsTo: string
  /** Last parcel dispatch date in the bundle. */
  parcelsTo: string
  /** Last advertising charge in the bundle. */
  adsTo: string
}

export function dataStamp(): DataStamp {
  const rows = parcels as unknown[][]
  const ship = rows
    .map((r) => (typeof r[4] === 'string' ? (r[4] as string).slice(0, 10) : ''))
    .filter(Boolean)
    .sort()
  const periods = SEED_STATEMENTS.map((s) => s.periodTo).sort()
  const ads = AD_CHARGES.map((c) => c.chargedOn).sort()
  return {
    builtAt: BUILD_STAMP,
    parcels: rows.length,
    statements: SEED_STATEMENTS.length,
    statementsTo: periods[periods.length - 1] ?? '—',
    parcelsTo: ship[ship.length - 1] ?? '—',
    adsTo: ads[ads.length - 1] ?? '—',
  }
}
