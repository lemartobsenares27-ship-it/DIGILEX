// Facebook ad spend, from the bank and card statements that actually paid it.
//
// This replaces a list transcribed from Meta's own transaction receipts, which
// was wrong by a factor of nearly seven for August — PHP23,752 of receipts
// against PHP160,812 actually charged. The receipts were not false; they were a
// fraction of the charges, because only some were uploaded and Meta issues one
// per payment attempt rather than one per day. Reading spend from receipts was
// the mistake. The statements are the record of money leaving.
//
// Two payment streams run in parallel and must BOTH be counted:
//
//   GOTYME  card ...9509, funded by transfers from MariBank. Carries the bulk
//           of the spend from late July onward.
//   RCBC    card ...7035 / ...8003. Carries July, nothing from 9 Aug to 22 Sep,
//           then a second stream of charges from 23 September.
//
// They were checked for double counting on date-and-amount: zero collisions.
// These are genuinely separate charges, not the same spend seen twice.
//
// Instalment lines on the RCBC card (UNLI 0% ... 01/03) and their reversals are
// excluded. Converting a charge to instalments does not spend money again, and
// counting both the original and the three parts would inflate July fourfold.
// Refunds are included as negative rows so a reversed charge nets to zero.
//
// Cards checked and found to carry NO advertising:
//
//   JCB Platinum ...2007. The 1 Oct 2026 statement is groceries, dining and
//   retail — NABE, DALI, Starbucks, Lifestyles — plus older instalment plans
//   for Octagon Computer (07/12) and Yamaha Kart Plaza (21/24). Not one
//   Facebook charge. It is listed here so it does not get re-examined every
//   time it turns up, and because its PHP12,800.74 a month of instalments is
//   real money leaving the same pocket even though no part of it is ad spend
//   or, on the face of it, a business cost.
//
// Coverage, which matters as much as the amounts: a month is only as complete
// as the statements behind it. RCBC's charges end 7 Oct 2026 because that is
// where its statement ends, NOT because the card went quiet — the next
// statement has not been read. The reason October is nonetheless believed
// complete is that GoTyme's daily spend steps from PHP2,635 to PHP7,841 on
// exactly the day RCBC stops, which is what moving the spend to one card looks
// like. If an RCBC statement covering 8 Oct to 7 Nov shows further Facebook
// charges, October's profit falls peso for peso and this note is how to know
// it was never verified.
//
// Amounts are integer centavos.

import raw from '../../data/jntAdCharges.json'

/**
 * The cards advertising is paid with.
 *
 * A LIST, not a hard-coded pair, because the pair was a trap. Every coverage
 * figure used to branch on the two names by hand, so adding a third card would
 * have widened the type, compiled cleanly, and then been left out of the
 * completeness check — which is the one place a missing card does real damage.
 * A card absent from that check makes a period look fully costed when part of
 * its advertising has not been read at all.
 *
 * To add a card: one entry here, its charges in jntAdCharges.json, and nothing
 * else. Everything downstream is derived.
 */
export interface AdCard {
  id: string
  /** As a person would say it. */
  label: string
  /** Where to go to get the charges. */
  where: string
  /**
   * The last day a statement has been read END TO END for this card. Not the
   * date of its last charge: a card with no charges for a week is either quiet
   * or unread, and only a statement tells you which.
   */
  completeThrough: string
}

export const AD_CARDS: AdCard[] = [
  { id: 'GOTYME', label: 'GoTyme card', where: 'the GoTyme app', completeThrough: '2026-11-16' },
  { id: 'RCBC', label: 'RCBC Airmiles card', where: 'the RCBC app', completeThrough: '2026-11-07' },
  // Three cards the owner confirmed on 25 Nov 2026 are ALL used for ads, with
  // not one statement read. Their balances that day came to PHP127,674.51:
  // Metrobank PHP34,613.86, PNB PHP44,006.14, Maya PHP49,054.51.
  //
  // completeThrough is the day before the first statement period, which is
  // this model's way of saying NOTHING has been read for them. It is not a
  // claim about when each card started running ads — nobody has said, and
  // guessing a start date would be inventing the one fact that decides how
  // much of the ad figure is missing.
  //
  // The effect is deliberate and is what the comment above this list warns
  // about: with an unread ad card in play, no period can be called fully
  // costed. AD_COMPLETE_THROUGH drops to 2026-08-27 and every margin in the
  // app reads as a best case until these statements arrive. That is the
  // truthful state. It was already true yesterday; the app just could not say
  // so, because it did not know these cards existed.
  // Metrobank is READ to 29 Nov. Fourteen posted FACEBK charges totalling
  // PHP89,898.72, which is the statement's whole "total amount due" — so the
  // card is nothing but advertising. One further charge of PHP5,895.00 on
  // 30 Nov is still UNPOSTED and is deliberately not recorded: it is not a
  // cost until it posts, and it will post about 1% higher.
  //
  // THE AMOUNTS HERE ARE THE POSTED ONES, NOT WHAT META BILLED. Metrobank
  // adds exactly 1% to every charge — PHP89,008.63 billed becomes
  // PHP89,898.72 posted, PHP890.09 of foreign-transaction fee on this card
  // alone in a fortnight. Ads Manager never shows it, so any figure taken
  // from Meta understates what advertising actually costs.
  // THE 1% IS PERMANENT. The owner called Metrobank on 2 December 2026 and
  // was told it cannot be removed, reduced or waived — there is no product
  // switch and no exception at volume. So it stops being something to dispute
  // and becomes a price on one card, which is a routing decision.
  //
  // It is a REAL cost and a SMALL one, and both halves of that matter.
  // PHP890.09 in a fortnight, about PHP23,200 a year at the current share of
  // spend. Against a week in which PHP40,653 of extra advertising bought
  // PHP36, or PHP51,043 of orders sitting unshipped on failed pickups, it is
  // the smallest lever on the board. Chasing it at the cost of ad capacity
  // would be the expensive mistake: a single day with no card to spend on
  // costs more in lost contribution than a fortnight of this fee.
  //
  // So: spend the fee-free cards first and let Metrobank take the overflow.
  // Never let the fee decide whether the ads run.
  { id: 'METROBANK', label: 'Metrobank card (…7297)', where: 'the Metrobank app', completeThrough: '2026-12-04' },
  // PNB is READ. Its recent-transactions list ends with "Nothing Follows" on
  // four FACEBK charges totalling PHP44,006.14 — exactly the card's
  // outstanding balance, so the whole card is advertising and nothing is
  // missing from it. Due on the 25th, confirmed by the owner.
  { id: 'PNB', label: 'PNB Travel Club card (…9771)', where: 'the PNB app', completeThrough: '2026-12-01' },
  // MAYA IS READ. The 12 November statement arrived on 2 December and it is
  // the one that unlocks every earlier month.
  //
  // PREVIOUS BALANCE 0.00, PAYMENTS 0.00. The card owed nothing at the start
  // of its 3 November cycle and nothing was paid into it during the cycle, so
  // there is no earlier spend sitting on this account unaccounted for. That is
  // what lets AD_COMPLETE_THROUGH finally move: this card was the only reason
  // September and October were marked "partial", and they were never short at
  // all — the card had not been used yet.
  //
  // Twelve FACEBK charges, 5 to 12 November, summing to PHP20,166.31, which is
  // the statement's own TOTAL AMOUNT DUE to the centavo. It says "Page 1 of 6"
  // but page 1 carries every transaction; the rest is the regulatory footer.
  { id: 'MAYA', label: 'Maya Black card (…2736)', where: 'the Maya app', completeThrough: '2026-11-12' },
]

/** Ad cards with no statement read at all, so their spend is entirely missing. */
/**
 * Cards with no statement read at all.
 *
 * Keyed off the date that means "nothing has ever been read for this card",
 * which is the day before the first statement period. Maya left this list on
 * 2 December 2026 and it is now empty — every ad card has a statement behind
 * it, for the first time since the cards were discovered.
 */
export const UNREAD_AD_CARDS = AD_CARDS.filter((c) => c.completeThrough <= '2026-08-27')

export type AdSource = string

export interface AdCharge {
  /** The day the card was charged. */
  chargedOn: string
  amount: number
  source: AdSource
}

type Packed = [chargedOn: string, amount: number, source: string]

export const AD_CHARGES: AdCharge[] = (raw as Packed[]).map(([chargedOn, amount, source]) => ({
  chargedOn,
  amount,
  source: source as AdSource,
}))

/** The last day a statement covers. Beyond this, spend is unknown, not zero. */
export const AD_COVERAGE_TO = AD_CHARGES.length > 0 ? AD_CHARGES[AD_CHARGES.length - 1].chargedOn : null

/**
 * The last day each card has a statement behind it.
 *
 * Per source, not just the latest overall, because the latest overall hides
 * the thing that matters: one card can be months behind while the other is
 * current, and the total then looks complete when it is not. RCBC's charges
 * stop on 7 Oct 2026 and GoTyme's run to 1 Nov, so any window reaching past
 * those dates is short by whatever the unread statements hold — which is the
 * whole of a PHP63,828 discrepancy against Meta's own figures that otherwise
 * looks like money appearing from nowhere.
 */
/**
 * RCBC statements that have been read in full, by statement date.
 *
 * The last charge SEEN is not the same as the last charge THERE. A statement
 * read end to end proves nothing is missing up to its cut-off; a list of
 * charges only proves what someone happened to enter. These are the ones
 * checked line by line.
 *
 * UNLI 0% INSTALMENTS ARE NOT AD SPEND. RCBC converts a Facebook charge to a
 * 0% instalment plan by CREDITING the original in full and posting the
 * instalments in its place — the 8 October statement shows GJMY28NHG4 reversed
 * at PHP5,264.67 and reposted as 1/03 at PHP1,754.89, which is the same money
 * three times over. The July PHP16,376.00 charge became XBR75XZPS at
 * PHP5,458.67 x 3 the same way.
 *
 * So only the ORIGINAL dated charge is advertising, and every "UNLI 0%" line,
 * every 00/03 reversal and every processing fee is deliberately excluded.
 * Entering the instalments as well would count the same advertising twice and
 * date it to the wrong month on top.
 */
export const RCBC_STATEMENTS_READ = [
  { statementDate: '2026-09-08', covers: 'instalment postings only — no new advertising on it' },
  { statementDate: '2026-10-08', covers: '23 Sep to 7 Oct, 15 Facebook charges totalling PHP59,137.08, all recorded' },
  {
    statementDate: '2026-11-08',
    covers:
      '8 Oct to 7 Nov. 15 Facebook charges on 8-12 Oct totalling PHP34,213.45, then nothing for 23 days, then PHP14,593.17 on 5 Nov. Additions tie to its own BALANCE END of PHP52,565.51 exactly.',
  },
] as const

/** The last RCBC statement cut-off proved complete, rather than merely seen. */
export const RCBC_COMPLETE_THROUGH = cardThrough('RCBC')

/**
 * GoTyme statements read in full.
 *
 * The 17 Oct - 10 Nov statement confirmed all 23 of its October charges were
 * already recorded and added 14 November ones. One 30 October charge of
 * PHP64.05 was refunded in full the same day and is deliberately NOT recorded:
 * a charge and its own refund are not advertising, they are nothing.
 */
export const GOTYME_COMPLETE_THROUGH = cardThrough('GOTYME')

/** A card's read-through date, or a loud failure if it is not registered. */
function cardThrough(id: string): string {
  const card = AD_CARDS.find((c) => c.id === id)
  if (!card) throw new Error(`Unknown ad card "${id}" — add it to AD_CARDS.`)
  return card.completeThrough
}

/** The last charge SEEN per card, which is not the same as read-through. */
export const COVERAGE_BY_SOURCE: Record<AdSource, string | null> = (() => {
  const out: Record<string, string | null> = {}
  for (const c of AD_CARDS) out[c.id] = null
  for (const c of AD_CHARGES) {
    const seen = out[c.source]
    if (seen === undefined || seen == null || c.chargedOn > seen) out[c.source] = c.chargedOn
  }
  return out
})()

/** Charges on a card whose id is not in AD_CARDS — always a mistake. */
export const UNREGISTERED_SOURCES: string[] = [
  ...new Set(AD_CHARGES.map((c) => c.source).filter((s) => !AD_CARDS.some((c) => c.id === s))),
].sort()

/**
 * The last day advertising is known in full.
 *
 * The EARLIEST read-through across EVERY registered card, not the latest: a
 * period is only fully costed once all of them have been read through it. One
 * card running to 10 November while another stops at the 7th means 8-10
 * November has some cards' spend and not others', and a total built from that
 * understates advertising without looking wrong.
 *
 * This is what stops a month repeating October's PHP41,570 problem, where a
 * month was reported far too profitable for weeks because the gap was real and
 * invisible. A new card added to AD_CARDS pulls this date back automatically,
 * which is the whole reason the cards are a list.
 */
export const AD_COMPLETE_THROUGH = AD_CARDS.reduce(
  (earliest, c) => (c.completeThrough < earliest ? c.completeThrough : earliest),
  AD_CARDS[0]?.completeThrough ?? '9999-12-31',
)

/** Ad spend charged within [from, to] inclusive. */
/**
 * Advertising that Meta's own reports show but no statement has billed yet.
 *
 * The card statements are the record of money leaving, and they stay that way.
 * But RCBC has no statement read past 7 October, and Meta's Ads Manager puts
 * October's spend across all four accounts at PHP277,777 against PHP236,208
 * charged. The difference is not missing money or another payment method — the
 * owner uses two cards and this is one of them, unread. Leaving it out made
 * every page report October PHP41,570 better than it was: PHP95,977 of profit
 * where the honest figure is PHP56,613.
 *
 * So it is accrued, dated across the days it was actually spent, and labelled
 * as an estimate rather than folded into the verified charges. When the
 * statement arrives, the real charges go into jntAdCharges.json and the
 * matching entry here is deleted — the `supersededBy` note says exactly what
 * replaces it.
 */
export interface AccruedAdSpend {
  from: string
  to: string
  amount: number
  source: AdSource
  basis: string
  supersededBy: string
}

export const ACCRUED_AD_SPEND: AccruedAdSpend[] = [
  // GONE, AND THE REASON MATTERS. An accrual of PHP10,696.46 stood here for
  // 8-11 November, pro-rated at PHP2,674.12 a day from an older estimate of
  // the gap between Ads Manager and the cards. The Maya statement now shows
  // what was actually spent in those four days: PHP17,947.31, on that card
  // alone. Real charges beat an apportioned guess, so the guess goes and the
  // charges stand in its place.
  //
  // It was an UNDERSTATEMENT of PHP7,250.85. That is the direction these
  // estimates have erred in every time: the spend an unread card was hiding
  // was larger than the gap-filling figure standing in for it.
  {
    // THE BIG ONE, and the reason November stopped reading like a miracle.
    //
    // Six Meta ad accounts exported for 12 Nov to 1 Dec: Lee-Ecom-Vntrs-2
    // PHP55,501.31, Lee-Ecom-Vntrs-3 PHP48,432.28, Lee-Ecom-Vntrs-5
    // PHP41,072.55, NimfsAct1 PHP40,733.55, alas1 PHP8,567.17 and
    // Lee-ad-acct-1 PHP773.19 — PHP195,080.05 in all, against PHP31,891.02
    // the app could see. PHP163,189.03 of advertising was simply absent.
    //
    // Card charges already verified inside this window are deducted so nothing
    // is counted twice: GoTyme PHP15,846.32 on 16 Nov, and PNB PHP44,006.14
    // across four FACEBK charges on 13 and 16 Nov. Every peso of PNB's balance
    // turned out to be advertising. What remains is accrued across 20 days.
    //
    // This is Ads Manager, not a statement, and Ads Manager has understated a
    // month by PHP137,060 before — so it is an ESTIMATE and stays flagged as
    // one. But an estimate measured across every account beats a verified
    // figure that is missing two thirds of the spend. When the Metrobank, PNB
    // and Maya statements arrive, their real charges replace this entry.
    from: '2026-11-12',
    to: '2026-12-01',
    amount: 3292875,
    source: 'UNKNOWN',
    basis:
      'Meta Ads Manager campaign export, 12 Nov to 1 Dec 2026, six accounts: PHP195,080.05 total spend on 987 reported purchases. Less the Meta-billed amounts now matched to cards inside the window — GoTyme PHP15,846.32, PNB PHP44,006.14, Metrobank PHP89,008.63 plus PHP5,895.00 on 30 Nov and PHP6,072.21 on 1 Dec as billed, and Maya PHP1,323.00 on 12 Nov — leaving PHP32,928.75 still unmatched. That remainder is the unread tail of RCBC and GoTyme plus Maya after its 12 Nov billing date. Source stays UNKNOWN because the export does not say which card paid.',
    supersededBy:
      'Maya from 13 Nov, RCBC from 8 Nov and GoTyme from 17 Nov. PNB, Metrobank and Maya to 12 Nov are read.',
  },
  // EMPTY, and that is the point: October advertising is no longer estimated
  // at all.
  //
  // An accrual stood here for PHP41,570 while RCBC had no statement past
  // 7 October, then for PHP7,356 once that statement arrived and showed the
  // spend had moved to GoTyme. The GoTyme statement for 17 October to
  // 10 November has now been read too, and every one of its 23 October
  // charges was already recorded — nothing was missing on that side either.
  //
  // So both cards are read end to end for October and they come to
  // PHP270,421.24. The PHP277,777 the residual was measured against was never
  // a statement: it was Meta's own 1 October to 4 November export with four
  // days of November taken off at its own daily rate. Two complete statements
  // beat an apportioned window, so the cards win and the accrual goes.
  //
  // The difference is PHP7,356, and it moves October profit UP by that much,
  // because the estimate had been charging advertising that no card ever
  // billed.
]

/** Accrued spend overlapping a window, apportioned by day. */
export function accruedBetween(from: string, to: string): number {
  let total = 0
  for (const a of ACCRUED_AD_SPEND) {
    const start = a.from > from ? a.from : from
    const end = a.to < to ? a.to : to
    if (end < start) continue
    const days = Math.round((Date.parse(a.to) - Date.parse(a.from)) / 86400000) + 1
    const covered = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1
    total += Math.round((a.amount * covered) / days)
  }
  return total
}

/**
 * What advertising cost over a window: charges that reached a statement, plus
 * spend that has happened and has not been billed yet.
 *
 * Both, deliberately. Counting only the charges understates a month whose
 * statements have not all arrived, and every page that asks this question is
 * asking what the period COST, not what has cleared a bank.
 */
export function adSpendBetween(from: string, to: string): number {
  return adChargedBetween(from, to) + accruedBetween(from, to)
}

/** Only what a statement actually billed. The verified figure. */
export function adChargedBetween(from: string, to: string): number {
  return AD_CHARGES.filter((c) => c.chargedOn >= from && c.chargedOn <= to).reduce((t, c) => t + c.amount, 0)
}

export function adChargesBetween(from: string, to: string): AdCharge[] {
  return AD_CHARGES.filter((c) => c.chargedOn >= from && c.chargedOn <= to)
}

/** Split by card, so the two streams can be seen separately. */
/**
 * Spend per card in a window.
 *
 * Seeded from AD_CARDS rather than a hardcoded pair. It used to start as
 * `{ GOTYME: 0, RCBC: 0 }`, so the first charge on any third card added a
 * number to `undefined` and the card's total rendered as NaN — which is how
 * PNB appeared the moment its charges were entered. A card that is registered
 * but has not spent in the window shows a clean zero, and a charge whose
 * source is not a registered card is still counted rather than dropped.
 */
export function adSpendBySource(from: string, to: string): Record<AdSource, number> {
  const out: Record<AdSource, number> = {}
  for (const c of AD_CARDS) out[c.id] = 0
  for (const c of adChargesBetween(from, to)) out[c.source] = (out[c.source] ?? 0) + c.amount
  return out
}
