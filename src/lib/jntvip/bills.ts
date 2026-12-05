// Recurring bills, and when each one is next due.
//
// WHY THIS IS NOT A LIST OF DATES. The tracker this replaces stored one fixed
// due date per bill and never moved it, so by the time it was looked at again
// every card read "Overdue 107d", "Overdue 136d", "Overdue 133d" — six bills
// apparently months late, on an account that was never cut off. They were
// being paid; the tracker simply could not roll forward.
//
// A badge that is always red teaches the reader to ignore badges, which is
// worse than having none. So a bill here carries the DAY of the month it falls
// due and the last month it was settled, and the next due date is computed
// from today. Marking it paid advances the month rather than flipping a flag.

import { jntVipDb } from './db'
import type { JntVipBillRow } from './types'

/** 'YYYY-MM' for a date. */
export function periodOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** The day a bill falls due in a given month, clamped to that month's length. */
function dueDate(year: number, monthIndex: number, dueDay: number): Date {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  return new Date(year, monthIndex, Math.min(dueDay, lastDay))
}

export type BillState = 'PAID' | 'AUTO' | 'NO_DATE' | 'OVERDUE' | 'DUE_SOON' | 'UPCOMING'

export interface BillStatus {
  bill: JntVipBillRow
  /** The month this status is about, 'YYYY-MM'. */
  period: string
  due: Date
  /** Negative when the due date has passed. */
  daysUntil: number
  state: BillState
}

/**
 * Where a bill stands today.
 *
 * The period being judged is the first month not yet settled. A bill paid
 * through this month is simply PAID — it is not shown as due again until the
 * month turns, which is the behaviour the old tracker lacked.
 */
export function billStatus(bill: JntVipBillRow, today = new Date()): BillStatus {
  const thisPeriod = periodOf(today)

  // Settled for this month (or beyond): nothing to do.
  if (bill.paidThrough && bill.paidThrough >= thisPeriod) {
    const next = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    return {
      bill,
      period: periodOf(next),
      due: dueDate(next.getFullYear(), next.getMonth(), bill.dueDay),
      daysUntil: Math.ceil((dueDate(next.getFullYear(), next.getMonth(), bill.dueDay).getTime() - startOfDay(today).getTime()) / 86400000),
      state: 'PAID',
    }
  }

  // Otherwise the open period is this month. A bill never recorded as paid is
  // judged on this month too, not on whenever it was first entered — an
  // unrecorded history is not evidence of months of arrears.
  // dueDay 0 means nobody knows the date yet. Picking one so the card has
  // something to show would put a red "overdue" badge on a guess, which is
  // worse than an obvious blank: the owner would chase a bill that may not be
  // late, or stop trusting the red badges that are real.
  if (bill.dueDay < 1) {
    return { bill, period: thisPeriod, due: startOfDay(today), daysUntil: 0, state: 'NO_DATE' }
  }

  const due = dueDate(today.getFullYear(), today.getMonth(), bill.dueDay)
  const daysUntil = Math.ceil((due.getTime() - startOfDay(today).getTime()) / 86400000)

  // An auto-debited bill is never "late": it leaves the account on its date
  // whether or not anyone remembered it. Calling it overdue puts a red badge
  // on the one bill that needs no action, which is how a reader learns to
  // ignore red badges. It can still FAIL for want of funds — that shows up as
  // a missing debit on the account, not as a reminder here.
  if (bill.autoDebit) return { bill, period: thisPeriod, due, daysUntil, state: 'AUTO' }

  const state: BillState = daysUntil < 0 ? 'OVERDUE' : daysUntil <= 5 ? 'DUE_SOON' : 'UPCOMING'
  return { bill, period: thisPeriod, due, daysUntil, state }
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Soonest first, with anything overdue at the top. */
export function sortByUrgency(list: BillStatus[]): BillStatus[] {
  const rank: Record<BillState, number> = { OVERDUE: 0, DUE_SOON: 1, NO_DATE: 2, UPCOMING: 3, AUTO: 4, PAID: 5 }
  return [...list].sort((a, b) => rank[a.state] - rank[b.state] || a.daysUntil - b.daysUntil)
}

/**
 * The bills the owner has shown, as starter rows.
 *
 * Amounts are 0 wherever none was given. That reads as "not set" on the page,
 * never as PHP0.00 — a bill with an unknown amount is the kind you are late on,
 * so pretending it is zero would hide exactly the ones worth seeing.
 *
 * Due days come from the dates in the owner's own tracker. Two carry a note
 * asking which card falls on the 25th and which on the 30th; that uncertainty
 * is kept on the row rather than resolved by guessing.
 */
export const SEED_BILLS: Omit<JntVipBillRow, 'id' | 'updatedAt'>[] = [
  {
    // Due on the 2nd, not the 12th. The first seed read 07/12/2026 off the old
    // tracker and took it as the 12th; the Maya app itself says the payment is
    // due 2 December. The app wins — the tracker's date was stale anyway.
    key: 'maya-card',
    label: 'Maya Black (…2736)',
    dueDay: 2,
    amount: 2016631,
    category: 'Credit card — Facebook Ads',
    account: 'Maya',
    scope: 'BUSINESS',
    autoDebit: false,
    note: 'PAID 2 Dec 2026, on its due day. Statement of 12 Nov 2026: PHP20,166.31 due, minimum PHP604.99, limit PHP65,000 — twelve FACEBK charges from 5 to 12 Nov that sum to the total exactly. Previous balance was PHP0.00, so November was this card\u2019s first use. Outstanding below is the PHP49,054.51 read on 25 Nov less that payment: charges between 13 and 25 Nov that the December statement will bill, and a floor rather than a reading, since spending may have continued after the 25th.',
    paidThrough: '2026-12',
    active: true,
    outstanding: 2888820,
    creditLimit: 6500000,
    balanceAsOf: '2026-12-02',
  },
  {
    key: 'internet',
    label: 'Wifi / Home Internet',
    dueDay: 15,
    amount: 0,
    category: 'Utilities',
    account: '',
    scope: 'BUSINESS',
    autoDebit: false,
    note: 'Amount and payment account not yet given.',
    paidThrough: '',
    active: true,
  },
  {
    key: 'unionbank-loan',
    label: 'UnionBank Loan',
    dueDay: 20,
    amount: 470000,
    category: 'Loan',
    account: 'UnionBank',
    scope: 'BUSINESS',
    autoDebit: true,
    note: 'Principal PHP150,000, started 15 Jul 2024. Auto-debited.',
    paidThrough: '',
    active: true,
  },
  {
    // Nothing due this month, but PHP44,006.14 outstanding: the 3 Nov statement
    // closed at zero and everything since is post-statement spend that lands on
    // the next one. A card showing PHP0.00 due is not a card with no debt.
    key: 'pnb-card',
    label: 'PNB Travel Club Platinum (…9771)',
    dueDay: 25,
    amount: 0,
    category: 'Credit card — Facebook Ads',
    account: 'PNB',
    scope: 'BUSINESS',
    autoDebit: false,
    note: 'Statement 3 Nov 2026 closed with nothing due. Used for ads, confirmed 25 Nov 2026.',
    // Total and minimum due both read PHP0.00, so there is nothing to pay for
    // November. The PHP44,006.14 outstanding lands on the next statement.
    paidThrough: '2026-11',
    active: true,
    outstanding: 4400614,
    creditLimit: 8800000,
    balanceAsOf: '2026-11-25',
  },
  {
    // Shown in the Metrobank app and on no list anywhere else. Its due day is
    // not on the screen, so it is left at 1 and marked as needing confirming
    // rather than guessed — a wrong due day is worse than an obvious blank.
    key: 'metrobank-card',
    label: 'Metrobank Credit Card (…7297)',
    dueDay: 0,
    amount: 0,
    category: 'Credit card — Facebook Ads',
    account: 'Metrobank',
    scope: 'BUSINESS',
    autoDebit: false,
    note: 'Statement 4 Dec 2026: PHP127,937.55 due 28 DECEMBER, minimum PHP4,477.81. Every charge on it is Facebook. 85.3% of the PHP150,000 limit used, PHP22,062.45 of headroom — about 3 days at the PHP7,608 a day it has been running since 29 Nov. LAST PAYMENT reads PHP0.00 with no date, which fits a card in its first billing cycle. Metrobank adds 1% to every Meta charge and confirmed on 2 Dec that it cannot be removed.',
    paidThrough: '',
    active: true,
    outstanding: 8989872,
    creditLimit: 15000000,
    balanceAsOf: '2026-12-01',
  },
  {
    key: 'rcbc-card-personal',
    label: 'RCBC Credit Card #1 (…2841-2007)',
    dueDay: 25,
    amount: 0,
    category: 'Credit card — personal',
    account: 'RCBC',
    scope: 'PERSONAL',
    autoDebit: false,
    note: 'Personal spend card. Confirm this is the 25th-due card, not the 30th.',
    paidThrough: '',
    active: true,
  },
  // THE AD CARD, now read from its own statement instead of guessed at.
  //
  // RCBC Airmiles Visa Signature 4279-3412-0105-7035, statement dated
  // 8 Nov 2026: PHP52,565.51 due 3 December, minimum PHP1,577.00, limit
  // PHP100,000. Every line on it is a Facebook charge, so the whole balance
  // is advertising and all of it is already inside the ad figure — this row
  // is a payment reminder, not a second expense.
  //
  // THE CARD NUMBER CHANGED BECAUSE THE CARD DID. This row used to read
  // "…6033-8003" with a guessed due day of the 30th. The owner confirmed on
  // 2 December that the …8003 card was LOST and RCBC issued
  // 4279-3412-0105-7035 against the SAME ACCOUNT. New plastic, not a new
  // account: one balance, one credit limit, one unbroken run of charges.
  //
  // SO THERE IS NOTHING TO SPLIT, AND THAT IS THE POINT. Treating a
  // replacement card as a second card would have doubled the ad total the
  // moment both numbers appeared in the same month — the charges before the
  // loss and after it are the same account's. adSpend.ts has only ever had
  // one RCBC source, so the ad figure was right throughout and needed no
  // change; only this reminder row carried the stale number.
  //
  // Nothing on the statement suggests the lost card was used by anyone else:
  // every charge on it is a FACEBK line and the month's total ties to Meta's
  // own export. Worth having checked, since a lost card is exactly where
  // that would show.
  {
    key: 'rcbc-card-ads',
    label: 'RCBC Airmiles Visa Signature (…7035)',
    dueDay: 3,
    amount: 5256551,
    category: 'Credit card — Facebook Ads',
    account: 'RCBC',
    scope: 'BUSINESS',
    autoDebit: false,
    note: 'PAID IN FULL 2 Dec 2026 from MariBank, a day early — this card is always paid in full, never the minimum. The PHP52,565.51 statement of 8 Nov is cleared, so 0 here means the statemented balance is settled; a charge posted after 8 Nov would not be in that figure, though RCBC has had no recorded charge since 5 Nov. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.',
    // Cleared. See the note: the statemented balance is settled, which is
    // not the same as a reading of the live card.
    outstanding: 0,
    creditLimit: 10000000,
    balanceAsOf: '2026-12-02',
    paidThrough: '2026-12',
    active: true,
  },
]

export interface BillSeedResult {
  added: number
  corrected: number
}

/**
 * A value this seed once wrote and has since been found wrong.
 *
 * The first seed read Maya's due date off the old tracker as 07/12/2026 and
 * took it as the 12th. The Maya app says the 2nd. Adding keys alone could never
 * fix that — the row already exists, so the better value would never land.
 *
 * The guard is equality with what the old seed wrote. If the stored row still
 * holds exactly the wrong values, nobody has edited it and it is safe to
 * correct. The moment the owner changes anything on that card, `was` stops
 * matching and their version is left alone for good.
 */
interface BillCorrection {
  key: string
  was: Partial<JntVipBillRow>
  set: Partial<JntVipBillRow>
}

const CORRECTIONS: BillCorrection[] = [
  {
    key: 'pnb-card',
    was: { category: 'Credit card' },
    set: { category: 'Credit card — Facebook Ads', note: 'Statement 3 Nov 2026 closed with nothing due. Used for ads, confirmed 25 Nov 2026.' },
  },
  {
    key: 'metrobank-card',
    was: { category: 'Credit card' },
    set: { category: 'Credit card — Facebook Ads' },
  },
  {
    // The ad card's real terms, from its 8 Nov 2026 statement. Guarded on the
    // guessed values so an owner who already corrected them keeps their figures.
    key: 'rcbc-card-ads',
    was: { dueDay: 30, amount: 0, label: 'RCBC Credit Card #2 (…6033-8003)' },
    set: {
      label: 'RCBC Airmiles Visa Signature (…7035)',
      dueDay: 3,
      amount: 5256551,
      outstanding: 0,
      creditLimit: 10000000,
      balanceAsOf: '2026-12-02',
      paidThrough: '2026-12',
      note: 'PAID IN FULL 2 Dec 2026 from MariBank, a day early — this card is always paid in full, never the minimum. The PHP52,565.51 statement of 8 Nov is cleared, so 0 here means the statemented balance is settled; a charge posted after 8 Nov would not be in that figure, though RCBC has had no recorded charge since 5 Nov. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.',
    },
  },
  {
    // For a browser that already applied the correction above and so carries
    // the interim note. Guarded on that exact text, so a note the owner has
    // since rewritten is left alone.
    key: 'rcbc-card-ads',
    was: { note: 'Statement 8 Nov 2026: PHP52,565.51 due 3 Dec, minimum PHP1,577.00. Every charge on it is Facebook. Previously recorded as "…6033-8003" due the 30th — confirm whether that was wrong or is a separate card.' },
    set: { note: 'PAID IN FULL 2 Dec 2026 from MariBank, a day early — this card is always paid in full, never the minimum. The PHP52,565.51 statement of 8 Nov is cleared, so 0 here means the statemented balance is settled; a charge posted after 8 Nov would not be in that figure, though RCBC has had no recorded charge since 5 Nov. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.' },
  },
  {
    // Settles the card for December on a browser that already holds the
    // pre-payment note.
    key: 'rcbc-card-ads',
    was: { note: 'Statement 8 Nov 2026: PHP52,565.51 due 3 Dec, minimum PHP1,577.00. Every charge on it is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic, so the balance and history carry straight over. Not a second card.' },
    set: { note: 'PAID IN FULL 2 Dec 2026 from MariBank, a day early — this card is always paid in full, never the minimum. The PHP52,565.51 statement of 8 Nov is cleared, so 0 here means the statemented balance is settled; a charge posted after 8 Nov would not be in that figure, though RCBC has had no recorded charge since 5 Nov. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.', paidThrough: '2026-12' },
  },
  {
    // RCBC paid IN FULL, confirmed 2 Dec. Catches a browser holding the
    // earlier "amount not stated" note.
    key: 'rcbc-card-ads',
    was: { note: 'PAID 2 Dec 2026 from MariBank, a day before the 3 Dec due date. Statement 8 Nov 2026 was PHP52,565.51, minimum PHP1,577.00; the amount actually paid was not stated, so the balance shown is still the 8 Nov statement figure and the live balance is unread. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.' },
    set: { note: 'PAID IN FULL 2 Dec 2026 from MariBank, a day early — this card is always paid in full, never the minimum. The PHP52,565.51 statement of 8 Nov is cleared, so 0 here means the statemented balance is settled; a charge posted after 8 Nov would not be in that figure, though RCBC has had no recorded charge since 5 Nov. Every charge on the card is Facebook. Replaces "…6033-8003", which was LOST — same RCBC account, new plastic. Not a second card.', outstanding: 0, balanceAsOf: '2026-12-02', paidThrough: '2026-12' },
  },
  {
    // Maya Black settled for December, confirmed on the 2nd, its due day.
    // outstanding and balanceAsOf are deliberately NOT touched: PHP49,054.51
    // was read on 25 Nov and no statement has ever been read for this card,
    // so what was paid is the PHP20,166.31 that fell due, which is not
    // necessarily the whole balance.
    key: 'maya-card',
    was: { paidThrough: '2026-11' },
    set: {
      paidThrough: '2026-12',
      note: 'PAID 2 Dec 2026, on its due day. Statement of 12 Nov 2026: PHP20,166.31 due, minimum PHP604.99, limit PHP65,000 — twelve FACEBK charges from 5 to 12 Nov that sum to the total exactly. Previous balance was PHP0.00, so November was this card\u2019s first use. Outstanding below is the PHP49,054.51 read on 25 Nov less that payment: charges between 13 and 25 Nov that the December statement will bill, and a floor rather than a reading, since spending may have continued after the 25th.',
    },
  },
  {
    // The 12 Nov statement, read 2 December. Guarded on the pre-statement
    // note so an owner-edited row is left alone.
    key: 'maya-card',
    was: { note: 'PAID 2 Dec 2026, on its due day. Online payments only, card not yet activated — so the balance on it is all online spend. The PHP49,054.51 total was read on 25 Nov and no statement has ever been read for this card, so the payment settles what fell due, not necessarily the whole balance.' },
    set: {
      label: 'Maya Black (…2736)',
      note: 'PAID 2 Dec 2026, on its due day. Statement of 12 Nov 2026: PHP20,166.31 due, minimum PHP604.99, limit PHP65,000 — twelve FACEBK charges from 5 to 12 Nov that sum to the total exactly. Previous balance was PHP0.00, so November was this card\u2019s first use. Outstanding below is the PHP49,054.51 read on 25 Nov less that payment: charges between 13 and 25 Nov that the December statement will bill, and a floor rather than a reading, since spending may have continued after the 25th.',
      outstanding: 2888820,
      balanceAsOf: '2026-12-02',
      paidThrough: '2026-12',
    },
  },
  {
    // The 4 December statement. The due day was never known until now — it is
    // the 28th — and the balance has grown from PHP89,898.72 to
    // PHP127,937.55, 85.3% of the limit, with no payment yet recorded.
    key: 'metrobank-card',
    was: { dueDay: 0 },
    set: {
      dueDay: 28,
      amount: 12793755,
      outstanding: 12793755,
      balanceAsOf: '2026-12-04',
      note: 'Statement 4 Dec 2026: PHP127,937.55 due 28 DECEMBER, minimum PHP4,477.81. Every charge on it is Facebook. 85.3% of the PHP150,000 limit used, PHP22,062.45 of headroom — about 3 days at the PHP7,608 a day it has been running since 29 Nov. LAST PAYMENT reads PHP0.00 with no date, which fits a card in its first billing cycle. Metrobank adds 1% to every Meta charge and confirmed on 2 Dec that it cannot be removed.',
    },
  },
  {
    key: 'maya-card',
    was: { dueDay: 12, amount: 0, label: 'Maya Credit Card (…1012)' },
    set: {
      dueDay: 2,
      amount: 2016631,
      label: 'Maya Black (Visa Platinum)',
      paidThrough: '2026-11',
      note: 'Online payments only, card not yet activated — so the balance on it is all online spend.',
    },
  },
]

/**
 * A change the OWNER asked for, applied exactly once.
 *
 * Different from a CORRECTION above, and the difference matters. A correction
 * repairs a value this seed itself got wrong, and guards on the wrong value
 * still being there. This applies a decision the owner stated — closing a card
 * — which no equality check can verify.
 *
 * So it is recorded in `meta` once it has run. Without that marker a seed that
 * runs on every page load would re-retire a card the owner later reopened,
 * and they would have no way to make it stick.
 */
interface BillOnceOp {
  id: string
  key: string
  set?: Partial<JntVipBillRow>
  /** Deletes the row outright. Only for a bill the owner has asked to remove. */
  remove?: boolean
}

const ONCE_OPS: BillOnceOp[] = [
  // BPI is closed and the owner asked for it to be removed outright, not
  // retired. Deleting it loses nothing: a bill row is a reminder, and no
  // financial figure is built from this table — the P&L is costed from
  // operatingExpenses, and advertising from the card statements. Whatever BPI
  // paid for before it closed is still in those figures and is untouched here.
  { id: 'bills.bpi-removed.2026-11-25', key: 'bpi-card', remove: true },
  {
    // The Metrobank balance more than doubled in six days, from PHP34,613.86
    // on 25 Nov to PHP89,898.72 on 1 Dec, as the Facebook charges landed.
    id: 'bills.metrobank-balance.2026-12-01',
    key: 'metrobank-card',
    set: {
      outstanding: 8989872,
      creditLimit: 15000000,
      balanceAsOf: '2026-12-01',
      category: 'Credit card — Facebook Ads',
      note: 'Every charge on this card is Facebook. Due day still not known — set it. 63.86% used at 1 Dec, PHP54,206.28 of headroom left. Metrobank adds 1% to every Meta charge as a foreign-transaction fee.',
    },
  },
]

/**
 * Loads the known bills.
 *
 * Adds any bill not present, corrects a row this seed itself got wrong and
 * nobody has touched since, and fills in a balance where the row carries none.
 * It never overwrites a figure the owner has entered.
 */
export async function seedBills(): Promise<BillSeedResult> {
  const existing = await jntVipDb.bills.toArray()
  const known = new Set(existing.map((b) => b.key))
  const missing = SEED_BILLS.filter((b) => !known.has(b.key))
  if (missing.length > 0) {
    await jntVipDb.bills.bulkAdd(missing.map((b) => ({ ...b, updatedAt: new Date().toISOString() })))
  }

  let corrected = 0
  const byKey = new Map(existing.map((b) => [b.key, b]))

  for (const c of CORRECTIONS) {
    const row = byKey.get(c.key)
    if (!row?.id) continue
    const untouched = Object.entries(c.was).every(([k, v]) => row[k as keyof JntVipBillRow] === v)
    if (!untouched) continue
    await jntVipDb.bills.update(row.id, { ...c.set, updatedAt: new Date().toISOString() })
    corrected++
  }

  // Balances are new information, not a correction: a row that has never
  // carried one gets it, and a row that already does is left as read.
  for (const seed of SEED_BILLS) {
    if (seed.outstanding == null) continue
    const row = byKey.get(seed.key)
    if (!row?.id || row.outstanding != null) continue
    await jntVipDb.bills.update(row.id, {
      outstanding: seed.outstanding,
      creditLimit: seed.creditLimit,
      balanceAsOf: seed.balanceAsOf,
      updatedAt: new Date().toISOString(),
    })
    corrected++
  }

  // Owner-stated changes, each applied at most once ever.
  for (const op of ONCE_OPS) {
    const done = await jntVipDb.meta.get(op.id)
    if (done) continue
    const row = byKey.get(op.key)
    if (row?.id) {
      if (op.remove) await jntVipDb.bills.delete(row.id)
      else if (op.set) await jntVipDb.bills.update(row.id, { ...op.set, updatedAt: new Date().toISOString() })
      corrected++
    }
    // Marked done even when the row was absent: it was just seeded with the
    // change already in it, and leaving the marker unset would make this run
    // again on every load forever.
    await jntVipDb.meta.put({ key: op.id, value: new Date().toISOString() })
  }

  return { added: missing.length, corrected }
}

/** Records a bill as settled for a month, and nothing more. */
export async function markBillPaid(id: number, period: string): Promise<void> {
  await jntVipDb.bills.update(id, { paidThrough: period, updatedAt: new Date().toISOString() })
}

/** Undoes a mark-as-paid by stepping the settled month back one. */
export async function unmarkBillPaid(id: number, period: string): Promise<void> {
  const [y, m] = period.split('-').map(Number)
  const prev = new Date(y, m - 2, 1)
  await jntVipDb.bills.update(id, {
    paidThrough: periodOf(prev),
    updatedAt: new Date().toISOString(),
  })
}
