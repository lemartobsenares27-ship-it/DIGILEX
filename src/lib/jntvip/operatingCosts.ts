// Running the business, as opposed to making or shipping the product.
//
// These are the costs that never appear on a courier statement or an ad receipt,
// which is exactly why they get forgotten: nobody sends you a bill that says
// "this is what today cost you". Left out, they made the operation look roughly
// PHP25,000 more profitable per month than it is.
//
// They do not all scale the same way, and that difference matters more than the
// amounts. A per-bottle cost grows as you sell more and is paid for by each sale.
// A per-day or per-month cost is there whether you sell one bottle or a thousand,
// so it is carried entirely by volume — and it is the reason a quiet month hurts
// out of proportion to the drop in orders.
//
// All amounts are integer centavos.

export type ExpenseBasis = 'PER_DAY' | 'PER_BOTTLE' | 'PER_MONTH'

export interface OperatingExpense {
  key: string
  label: string
  basis: ExpenseBasis
  rate: number
  detail: string
  /** True where the rate was inferred rather than stated, so the page can say so. */
  assumed?: boolean
  /** Superseded rows: kept so past figures stay explainable, never charged. */
  retired?: boolean
  /** Working days per week for a PER_DAY cost. Defaults to 7. */
  daysPerWeek?: number
  /** The window this rate applies to. Null on either side means open-ended. */
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

/**
 * The day the CSR admin's rate was assumed to step from PHP500 to PHP700.
 *
 * SUPERSEDED, kept because the two probation-rate rows below still reference it
 * and those rows are retired rather than deleted. The rate was later stated
 * directly as PHP550 a day, which is what `staff-csr-stated` now charges. Were
 * the probation story to be reinstated, this is still the date to edit.
 */
export const CSR_RATE_CHANGES_ON = '2026-10-01'

/**
 * The day BOTH CSR admins moved to PHP870 a day, five days a week, 8am-6pm.
 *
 * Stated by the owner on 1 December 2026: "starting november 16 until to
 * recent both 2 csr admin is 870 per day". Two corrections in one sentence —
 * the date is the 16th, not the 17th, and there are TWO of them, not one. The
 * day rate barely moved (PHP875 to PHP870); the headcount doubled the cost.
 *
 * PHP870 is read as EACH. That is the natural reading of "both 2 csr admin is
 * 870 per day" and it is also the dearer one, which is how an unsettled rate
 * is treated throughout this file: overstate payroll rather than flatter
 * profit.
 *
 * The earlier PHP550 x 6 row is CLOSED at this date rather than rewritten, so
 * September to mid-November stay costed at what was actually paid then.
 *
 * WHAT THIS STILL DOES NOT SAY: when the second CSR started. Every row before
 * this date charges ONE person, because one is all anybody has stated for that
 * period. If both were on the payroll in September and October those months are
 * short by a second CSR's wages and lunches, and the owner is the only person
 * who can say. It is surfaced on the Expenses page rather than guessed at.
 */
export const CSR_NEW_RATE_FROM = '2026-11-16'

/** An average calendar month, used to pro-rate monthly bills across a statement period. */
export const DAYS_PER_MONTH = 30.4375

/**
 * The day "what does a day cost right now" is priced at, when no date is given.
 *
 * Every rate above is either open-ended or closed before this date, so it
 * selects the current rate for each cost without a caller having to know which
 * rows were superseded and when.
 */
export const RATES_KNOWN_TO = '2026-12-31'

/**
 * What October's payroll actually looked like leaving the bank.
 *
 * The MariBank statement for 1-31 Oct 2026 was reconciled transaction by
 * transaction. Its PDF does not say which column an amount sits in, so the
 * direction of all 70 entries was solved against the daily balances in the
 * interest table: every day resolved to exactly one possible set of signs, and
 * the derived totals match the statement's own PHP396,178.23 out and
 * PHP393,010.00 in to the centavo.
 *
 * Three payments looked like wages. Only one is.
 *
 *   Drew Marcian Evangelio Abanes  PHP14,500  (7,000 on 9 Oct, then 3,750 on
 *                                  the 18th and 25th - 3,750 is five days at
 *                                  PHP750, confirming the weekly rate).
 *                                  Confirmed paid in full for October, so the
 *                                  PHP16,500 charged below stands and the
 *                                  PHP2,000 not visible here went through
 *                                  another channel.
 *
 * The other two are suppliers, both stated as such: "Pk" at PHP5,536 pays for
 * product labels, and Jessel Padrogado Villas at PHP5,450 pays for bottles.
 * With Majestic Line's capsules and Germike's packaging that is the whole
 * PHP40 build - capsules, bottles, labels, outer packaging - and all four are
 * therefore already inside the per-bottle cost. None may be added again.
 *
 *   capsules   Majestic Line   PHP37,800
 *   bottles    Jessel          PHP 5,450
 *   labels     Pk              PHP 5,536
 *   packaging  Germike         PHP 3,340
 *                              PHP52,126 paid, against PHP65,443 of product
 *                              cost charged for the bottles actually
 *                              delivered. Paying less than is charged is the
 *                              right direction: stock is bought in batches
 *                              ahead of the month it ships in.
 *
 * So the only payroll on that statement is Marcian's. The CSR admin's
 * PHP17,050 leaves through GCash, and payroll is NOT lowered to what one
 * account shows.
 *
 * GCASH IS A PAYMENT RAIL, NOT A HIDDEN POCKET. MariBank's transaction history
 * for 1-16 November names every GCash transfer, and they go to people whose
 * costs this model already carries:
 *
 *   Pk                      PHP 3,490.20   labels - inside the PHP40 bottle
 *   Drew Marcian Abanez     PHP 7,250.00   wages - inside payroll
 *   Ro****O B.              PHP 6,650.00   almost certainly the CSR admin
 *   own GCash wallet        PHP 9,500.00   unclassified
 *                           PHP26,890.20
 *
 * Marcian's 8 November transfer is PHP3,750.00, which is five days at PHP750
 * exactly - the modelled rate, confirmed by a payment rather than stated. The
 * Ro****O B. transfers of PHP3,250 and PHP3,400 sit either side of the
 * PHP3,300 a week the CSR is modelled at (PHP550 x 6 days), which is why that
 * identification is likely; it is an inference from the amounts, not a name
 * anyone has confirmed.
 *
 * SO THE TRANSFERS MUST NOT BE CHARGED AS EXPENSES. The owner's instinct that
 * money leaving MariBank for GCash is already spent is right about the cash and
 * wrong about the accounting: it is spent, but on labels and wages this model
 * charges at their own rates. Charging the transfer as well would count Pk and
 * Marcian twice. Only the PHP9,500 to the owner's own wallet is genuinely
 * unaccounted, and it is personal until something says otherwise.
 *
 * Two cross-checks from the same history, both exact: MariBank pays the RCBC
 * card PHP57,277.96 on 3 November and RCBC's statement shows that payment on
 * the same day; MariBank sends PHP30,000 to the owner's own account on
 * 6 November and GoTyme's statement shows PHP30,000 arriving from MariBank
 * that day. The funding chain is visible end to end.
 *
 * Everything else is already accounted for and must not be added again:
 * PHP251,803 of transfers to the owner's own accounts (which fund the GoTyme
 * ad card) and PHP51,101.36 of RCBC card bills (those cards ARE the ad spend).
 *
 * THE MARICARD. A third card, MariBank's own MariCard Credit (529416****6272),
 * came to light in November. Its 16 Oct - 15 Nov statement is PHP23,137.00 and
 * every line on it is a Shopee purchase. The merchants are now identified:
 *
 *   Villas Budgetarian Store  PHP11,924  7 purchases  Jessel Villas, the
 *                                                     bottle supplier -
 *                                                     CONFIRMED by the owner,
 *                                                     so this is stock and is
 *                                                     already inside the PHP40
 *                                                     a bottle. Not deducted
 *                                                     again.
 *   Packaging Empire          PHP   355                packaging - same
 *   SKINTIFIC, KCREN-Sport    PHP   791                stated personal:
 *                                                     skincare and sportswear
 *
 * The rest - Greenmanna Avenue, tbmax, NOVEMSHOP, Dawn Light, Deli Office,
 * ELEGANCE, ecomart_888 - are unclassified, and about PHP6,353 of the
 * statement's rows have not been seen at all. So the card is NOT charged
 * anywhere yet: a third of it unread is not a basis for moving money either
 * way, and the largest known line is stock that is already counted.
 *
 * The PHP19,043.87 Shopee payment of 3 Oct is a SUPPLIER payment: mostly
 * business stock, as stated. That puts it with Majestic Line, Jessel, Pk and
 * Germike, inside the PHP40 a bottle, and it must not be deducted again.
 *
 * The supplier total is what settles it. Without Shopee, October's stock
 * purchases came to PHP52,126 against PHP68,480 of product cost charged for
 * the bottles actually shipped — buying PHP16,354 less stock than went out of
 * the door, which one month can do by drawing down what is on the shelf but
 * no business can keep doing. With Shopee counted, purchases are PHP71,170
 * against PHP68,480 charged: slightly ahead, which is what buying in batches
 * looks like. The arithmetic agrees with what was said about it.
 *
 * Treating it as personal spending, as an earlier reading did, took PHP9,522
 * off the owner's take-home for money that had gone into stock they will sell.
 */
/**
 * UNIONBANK ...4912 — THE SOFTWARE ACCOUNT. READ, RECONCILED, AND STILL SHORT
 * OF TWO MONTHS.
 *
 * Two exports, sent 10 and 11 December 2026. They overlap and they JOIN: the
 * second closes 8 November at PHP39.70 and the first opens 16 November from
 * PHP39.70. Every balance chains across both, so 8 November to 9 December is
 * one continuous ledger with nothing hidden in it. The account is a
 * pass-through: MariBank tops it up by QR to within pesos of each charge and
 * it drains back to near zero.
 *
 * WHY IT WAS EVER MISSED, BECAUSE THE REASONING LOOKED SOUND. This repo
 * excludes transfers between the owner's own accounts on the principle that
 * moving money is not spending it: MariBank funds the GoTyme card, and that
 * card's charges are already counted as advertising, so counting the transfer
 * too would charge the same advertising twice. That principle is correct and
 * it stays. It was applied to PHP251,803 of November transfers "to the owner's
 * own accounts" and the enquiry stopped there. The transfer is indeed not an
 * expense. What the receiving account SPENDS is, and nobody looked.
 *
 * WHAT THE SECOND EXPORT CHANGED, HAVING BEEN ASKED FOR ONLY TO CONFIRM A
 * COUNT. It overturned two things the first had been read to mean:
 *
 *   - A FOURTH PAYEE. Kie AI, PHP324.98 on 8 November. It had never been
 *     named and could not have been guessed.
 *   - PANCAKE BILLS TWICE, PHP2,440.00 on the 8th and PHP1,580.00 on the
 *     17th. It had been charged as one PHP1,580.00 subscription.
 *
 * And it settled the open question: Botcake billed THREE units on 8 November
 * and TWO on 9 December, so that group does renew monthly and one of the
 * three lapsed. Eight units in November, seven forward.
 *
 * NOVEMBER COST PHP11,067.57, against a forward run rate of PHP7,693.82. The
 * difference is PHP3,374 of charges that did not recur, so November is costed
 * at what it actually cost and December onward at what is evidenced to
 * recur — two rows per payee, the November one closed at 1 December.
 *
 * WHAT IS STILL NOT COVERED: 1-7 November, and everything before it. The
 * account held PHP93.50 on the morning of the 8th, which is its normal
 * near-empty resting state and says nothing either way about the first week.
 * September and October remain uncosted, and both services were demonstrably
 * running then — this app reads POS exports Pancake produced in September. So
 * those two months are too profitable by somewhere between PHP7,700 and
 * PHP11,000 each. They are NOT back-charged: inventing two months of a rate
 * nobody has seen is the mistake this file exists to avoid.
 *
 * TO CLOSE THE REST: the same transaction history from 1 September 2026.
 */
export const SOFTWARE_ACCOUNT = {
  account: 'UnionBank \u20264912',
  label: 'UnionBank \u20264912 (software account)',
  fundedBy: 'MariBank, by QR transfer',
  payees: ['Botcake', 'Pancake POS', 'Claude', 'Kie AI'],
  statedOn: '2026-12-11',
  /** Two exports that join at PHP39.70 on 8 Nov. Balances chain across both. */
  exportFrom: '2026-11-08',
  exportTo: '2026-12-09',
  /** Charged from here. Earlier months are uncosted, not zero. */
  chargedFrom: '2026-11-01',
  /** Months the services ran but no statement has been seen for. */
  uncostedMonths: ['2026-09', '2026-10'],
  /** What November actually cost, 8-30 Nov, reconciled to the centavo. */
  novemberMeasured: 1106757,
  /** What is evidenced as recurring from December. PHP3,374 less than November. */
  forwardMonthly: 462665 + 158000 + 148717,
} as const

export const OPERATING_EXPENSES: OperatingExpense[] = [
  // Payroll, per person, because one blended "support" rate was wrong in both
  // directions: Marcian works five days a week, not seven, and the CSR admin
  // costs more than the old PHP600 figure once past probation.
  {
    key: 'staff-marcian',
    label: 'Marcian',
    basis: 'PER_DAY',
    rate: 75000,
    daysPerWeek: 5,
    detail: 'PHP750 a day, five days a week',
  },
  // The CSR admin's rate, as stated: PHP550 a day. It replaces a two-row
  // probation model (PHP500 for a fortnight, then PHP700) that was inferred from
  // a description and never confirmed. Those rows are retired, not deleted —
  // they are what the earlier figures were built on, and deleting them would
  // make past numbers impossible to explain.
  // The CSR admin is paid through GCash, and MariBank's history names the
  // recipient: Ro****O B., confirmed by the owner. Two payments of PHP3,250 and
  // PHP3,400 sat either side of the PHP3,300 this row charged, which is what
  // identified them.
  {
    key: 'staff-csr-stated',
    label: 'CSR admin (to 15 Nov)',
    basis: 'PER_DAY',
    rate: 55000,
    // Six, not seven. Stated as "6 or 5 days", and six is the dearer of the
    // two — an unsettled rota should overstate payroll rather than flatter
    // profit.
    daysPerWeek: 6,
    effectiveTo: CSR_NEW_RATE_FROM,
    detail: 'PHP550 a day, six days a week (stated as six or five)',
  },
  // From 16 November: TWO CSR admins at PHP870 a day each, five days a week,
  // 8am to 6pm. PHP1,740 a day, PHP8,700 a week — against the PHP3,300 a week
  // one CSR cost at PHP550 x 6. That is PHP5,400 a week, about PHP23,400 a
  // month, of payroll the model was not charging.
  //
  // ONE ROW FOR TWO PEOPLE, which the rest of this file argues against. It is
  // deliberate. Payroll is split per person wherever the people differ, and
  // these two do not: same rate, same rota, same terms, stated together in one
  // breath. Two identical rows would add a line to every expense table and no
  // information. The headcount is in the label and in the detail so the figure
  // cannot be mistaken for one person on a very good wage.
  //
  // The key still says nov17 because a key is an identifier, not a date.
  // Renaming it would make every browser that already holds the old row seed a
  // second one beside it and charge the CSRs twice — the exact trap the retired
  // rows below exist to document. The date moved; the identity did not.
  //
  // The old row is CLOSED at this date rather than edited. Editing it would
  // restate every month already closed at a rate nobody was paid then, which
  // is the one thing a cost model must never do.
  {
    key: 'staff-csr-nov17',
    label: 'CSR admin x2',
    basis: 'PER_DAY',
    rate: 174000,
    daysPerWeek: 5,
    effectiveFrom: CSR_NEW_RATE_FROM,
    detail: 'PHP870 a day each, two of them, five days a week, 8am-6pm — stated 1 Dec 2026',
  },
  // Merienda for both staff: PHP50 a day between them, stated 17 Nov 2026 and
  // described as how it has always worked, so it is charged from the start
  // rather than from the day it was mentioned. It is small — about PHP217 a
  // month — but a cost that exists is charged whether or not it is large, and
  // leaving it out would have every past month slightly too profitable.
  //
  // One row for the pair because that is how it was stated: PHP50 a day
  // BETWEEN them, not each. Lunch below is the opposite — stated per head —
  // and is charged that way.
  {
    key: 'staff-merienda',
    basis: 'PER_DAY',
    label: 'Merienda (both staff)',
    rate: 5000,
    daysPerWeek: 5,
    detail: 'PHP50 a day between the two of them, on working days',
  },
  // LUNCH. PHP150 each, stated 17 Nov 2026, and free every working day for as
  // long as both have worked here — so, like merienda, charged from the start
  // and not from the day it was named. This was the largest cost the model
  // knew it was missing: about PHP1,650 a week, roughly PHP7,150 a month,
  // which is more than thirty times the merienda it sat next to.
  //
  // Charged PER HEAD, on each person's own rota, rather than as a flat pair
  // rate. The two did not work the same week until 17 November: Marcian five
  // days, the CSR six. A flat PHP300 a day across five days would miss the
  // CSR's sixth lunch every week — PHP150 a week, nearer PHP650 a month —
  // and it would miss it in the flattering direction. The same reason payroll
  // itself is per person here.
  {
    key: 'staff-lunch-marcian',
    basis: 'PER_DAY',
    label: 'Lunch (Marcian)',
    rate: 15000,
    daysPerWeek: 5,
    detail: 'PHP150 a day, five days a week — stated 17 Nov 2026',
  },
  // The CSR's lunch follows the CSR's rota, so it is split at the same date
  // their pay was, and for the same reason: closing the old row rather than
  // editing it keeps every month already closed at the days actually worked.
  {
    key: 'staff-lunch-csr-stated',
    basis: 'PER_DAY',
    label: 'Lunch (CSR admin, to 15 Nov)',
    rate: 15000,
    daysPerWeek: 6,
    effectiveTo: CSR_NEW_RATE_FROM,
    detail: 'PHP150 a day, six days a week (the rota stated for that period)',
  },
  // TWO lunches from 16 November, because there are two CSRs. PHP300 a day on
  // their rota, not PHP150 — the lunch follows the head, which is the whole
  // reason this cost is charged per person instead of as a flat pair rate.
  {
    key: 'staff-lunch-csr-nov17',
    basis: 'PER_DAY',
    label: 'Lunch (CSR admin x2)',
    rate: 30000,
    daysPerWeek: 5,
    effectiveFrom: CSR_NEW_RATE_FROM,
    detail: 'PHP150 a day each, two of them, five days a week — stated 1 Dec 2026',
  },
  {
    key: 'staff-csr-probation',
    label: 'CSR admin (probation rate, retired)',
    basis: 'PER_DAY',
    rate: 50000,
    daysPerWeek: 7,
    effectiveTo: CSR_RATE_CHANGES_ON,
    detail: 'Inferred PHP500/day probation rate — superseded by the stated PHP550',
    assumed: true,
    retired: true,
  },
  {
    key: 'staff-csr',
    label: 'CSR admin (post-probation rate, retired)',
    basis: 'PER_DAY',
    rate: 70000,
    daysPerWeek: 7,
    effectiveFrom: CSR_RATE_CHANGES_ON,
    detail: 'Inferred PHP700/day rate — superseded by the stated PHP550',
    assumed: true,
    retired: true,
  },
  {
    key: 'fulfillment',
    label: 'Warehouse packers (fulfilment)',
    basis: 'PER_BOTTLE',
    rate: 600,
    detail: 'The logistics packers, at PHP6 a bottle — charged on every bottle that leaves, including ones that come back',
  },
  {
    // ESTIMATE, CLOSED 31 OCTOBER. PHP6,000 was the figure the owner gave
    // before any bill had been seen. The November bill then came in at
    // PHP5,131.99, so the estimate is closed rather than edited and the real
    // amount runs from 1 November — every month costed at PHP6,000 was costed
    // on the best information available at the time and stays that way.
    key: 'electricity',
    label: 'Electricity (Meralco, estimated to Oct)',
    effectiveTo: '2026-11-01',
    basis: 'PER_MONTH',
    rate: 600000,
    detail: 'The monthly Meralco bill, pro-rated across the period',
  },
  {
    // The actual bill, paid from MariBank on 19 November 2026: PHP5,131.99.
    // One observed bill rather than a run of them, so it will move — but a
    // real payment beats a round number, and it is PHP868 a month cheaper
    // than the estimate it replaces.
    key: 'electricity-nov',
    label: 'Electricity (Meralco)',
    basis: 'PER_MONTH',
    rate: 513199,
    effectiveFrom: '2026-11-01',
    detail: 'The Meralco bill actually paid on 19 Nov 2026, pro-rated across the period',
  },
  {
    key: 'internet',
    label: 'Internet',
    basis: 'PER_MONTH',
    rate: 100000,
    detail: 'Monthly connection, pro-rated across the period',
  },

  // SOFTWARE, read off UnionBank ...4912. Two exports, 8-30 Nov and 16 Nov -
  // 9 Dec, sent 10 and 11 December 2026. They overlap and they JOIN: the first
  // closes 8 November at PHP39.70 and the second opens 16 November from
  // PHP39.70. Every balance chains across both, so 8 November to 9 December is
  // continuous and complete, and no payee is hiding between the rows.
  //
  // The account is a pass-through. MariBank tops it up by QR to within pesos
  // of each charge and it drains back to near zero. November: PHP11,041.00 in,
  // PHP11,067.57 out, PHP93.50 opening, PHP66.93 closing. It reconciles to the
  // centavo.
  //
  // All four payees are foreign merchants (Singapore, United States), so these
  // peso figures already carry whatever UnionBank charges for a foreign card
  // transaction. Unlike the Metrobank ad charges, nothing is grossed up.
  //
  // NOVEMBER IS CHARGED AT WHAT IT ACTUALLY COST, NOT AT A RUN RATE, because
  // the two differ by PHP3,374 and the run rate is the smaller. Three things
  // charged in November did not recur in December:
  //
  //   - Pancake billed TWICE, PHP2,440.00 on the 8th and PHP1,580.00 on the
  //     17th. The 8th charge was due again on 8 December and did not come.
  //   - Kie AI charged PHP324.98 on the 8th, once, and never again.
  //   - Botcake billed THREE units on the 8th and only TWO on 9 December.
  //
  // Each November row therefore CLOSES at 1 December and a December row opens
  // beside it at the forward rate, the same shape the Meralco estimate uses.
  // Rates are grossed by DAYS_PER_MONTH/30 so that a 30-day November charges
  // the measured cash rather than 98.6% of it.
  //
  // STILL NOT COVERED: 1-7 November, and everything before. The account held
  // PHP93.50 on the morning of the 8th, which is its normal near-empty resting
  // state and says nothing either way about the first week. September and
  // October remain uncosted.
  {
    // 8 Nov: 3 x PHP649.94. 27 Nov: 2 x PHP657.12. 30 Nov: PHP1,971.36, which
    // is 3 x 657.12 to the centavo. Eight units, PHP5,235.42.
    key: 'software-botcake',
    label: 'Botcake (Nov, measured)',
    basis: 'PER_MONTH',
    rate: Math.round((523542 * DAYS_PER_MONTH) / 30),
    effectiveFrom: '2026-11-01',
    effectiveTo: '2026-12-01',
    detail: 'Eight charges on UnionBank ...4912 in November: three on the 8th, two on the 27th, three on the 30th',
  },
  {
    // PHP2,440.00 on the 8th and PHP1,580.00 on the 17th. Two different
    // amounts nine days apart, so not one monthly subscription.
    key: 'software-pancake',
    label: 'Pancake POS (Nov, measured)',
    basis: 'PER_MONTH',
    rate: Math.round((402000 * DAYS_PER_MONTH) / 30),
    effectiveFrom: '2026-11-01',
    effectiveTo: '2026-12-01',
    detail: 'Two charges on UnionBank ...4912 in November: PHP2,440.00 on the 8th and PHP1,580.00 on the 17th',
  },
  {
    key: 'software-claude',
    label: 'Claude subscription (Nov, measured)',
    basis: 'PER_MONTH',
    rate: Math.round((148717 * DAYS_PER_MONTH) / 30),
    effectiveFrom: '2026-11-01',
    effectiveTo: '2026-12-01',
    detail: 'PHP1,487.17 charged 16 Nov 2026 on UnionBank ...4912',
  },
  {
    // A FOURTH PAYEE, found only on the second export. One charge, 8 November,
    // US merchant. The window runs to 9 December, so an 8 December renewal
    // would have shown and did not. Read as a one-off credit purchase and
    // charged to November alone, with no December row.
    key: 'software-kie-ai',
    label: 'Kie AI (Nov, one-off)',
    basis: 'PER_MONTH',
    rate: Math.round((32498 * DAYS_PER_MONTH) / 30),
    effectiveFrom: '2026-11-01',
    effectiveTo: '2026-12-01',
    detail: 'PHP324.98 charged 8 Nov 2026 on UnionBank ...4912. Did not recur by 9 Dec, so charged once',
  },

  // DECEMBER ONWARD: only what is evidenced as recurring.
  {
    // Seven units at the latest PHP660.95. The 8th-of-the-month group is
    // CONFIRMED recurring - three charged 8 Nov, two charged 9 Dec - and one
    // of those three lapsed, which is where 8 becomes 7. The 27th and 30th
    // groups have been seen once each and are assumed to renew; December's
    // own statement will say.
    key: 'software-botcake-dec',
    label: 'Botcake (Messenger automation)',
    basis: 'PER_MONTH',
    rate: 462665,
    assumed: true,
    effectiveFrom: '2026-12-01',
    detail: 'Seven subscriptions at PHP660.95, renewing on the 9th, 27th and 30th. Runs the Messenger funnel behind the ad conversations',
  },
  {
    // Only the 17th charge. The PHP2,440.00 of 8 November was due again on
    // 8 December and did not come, so it is not carried forward.
    key: 'software-pancake-dec',
    label: 'Pancake POS',
    basis: 'PER_MONTH',
    rate: 158000,
    assumed: true,
    effectiveFrom: '2026-12-01',
    detail: 'PHP1,580.00 on the 17th. The POS every order export in this app comes out of. The PHP2,440.00 charged 8 Nov did not recur',
  },
  {
    // Charged to the business because it is paid out of the business software
    // account, the same test as Pancake and Botcake: where the money left
    // from, not what it feels like. A separate row so it can be reclassified
    // as personal in one line if the owner reads it the other way.
    key: 'software-claude-dec',
    label: 'Claude subscription',
    basis: 'PER_MONTH',
    rate: 148717,
    assumed: true,
    effectiveFrom: '2026-12-01',
    detail: 'PHP1,487.17 a month on UnionBank ...4912. Business software by where it is paid from; say the word and it moves to personal',
  },
]

/**
 * Owner-stated changes to rows a browser may ALREADY HOLD.
 *
 * `seedOperatingExpenses` only ever adds a key it has not seen, because the
 * constants above are a starting point and an owner who edits a rate has to
 * keep their figure. That is the right default and it has a hole in it: a
 * correction to a rate the owner never touched would never reach them, because
 * their browser seeded the old row weeks ago and will not seed it again. The
 * CSR rate would have gone on reading PHP875 for one person on every machine
 * that had already loaded the app.
 *
 * Worse, a row that is CLOSED in this file but open-ended in the browser gets
 * charged alongside its replacement. The Meralco estimate shipped exactly that
 * way: `electricity-nov` seeded as a new key while `electricity` stayed
 * open-ended, so both were billed. The correction below shuts it.
 *
 * So each entry states what the row must still LOOK LIKE to be eligible. `was`
 * is the exact value this file once seeded. If any of those fields has moved,
 * the row has been edited by hand and is left alone — a hand figure always
 * beats a seeded one, the same rule `parcelSeed.ts` applies with its `raw`
 * guard. Nothing here overwrites a number the owner typed.
 */
interface ExpenseCorrection {
  key: string
  /** The seeded value the row must still carry. Any drift means hands off. */
  was: Record<string, unknown>
  set: Partial<OperatingExpense>
  why: string
}

const EXPENSE_CORRECTIONS: ExpenseCorrection[] = [
  {
    // Two CSRs at PHP870 each, from the 16th, not one at PHP875 from the 17th.
    key: 'staff-csr-nov17',
    was: { rate: 87500, effectiveFrom: '2026-11-17' },
    set: {
      label: 'CSR admin x2',
      rate: 174000,
      effectiveFrom: CSR_NEW_RATE_FROM,
      detail: 'PHP870 a day each, two of them, five days a week, 8am-6pm — stated 1 Dec 2026',
    },
    why: 'Two CSR admins at PHP870 a day each from 16 Nov 2026',
  },
  {
    key: 'staff-lunch-csr-nov17',
    was: { rate: 15000, effectiveFrom: '2026-11-17' },
    set: {
      label: 'Lunch (CSR admin x2)',
      rate: 30000,
      effectiveFrom: CSR_NEW_RATE_FROM,
      detail: 'PHP150 a day each, two of them, five days a week — stated 1 Dec 2026',
    },
    why: 'Two lunches from 16 Nov 2026, because there are two CSRs',
  },
  {
    // The old rate ran out ON the 15th: `effectiveTo` is the day the rate
    // stops, which is the day its replacement starts.
    key: 'staff-csr-stated',
    was: { effectiveTo: '2026-11-17' },
    set: { label: 'CSR admin (to 15 Nov)', effectiveTo: CSR_NEW_RATE_FROM },
    why: 'The single-CSR rate ran to 15 Nov, not 16 Nov',
  },
  {
    key: 'staff-lunch-csr-stated',
    was: { effectiveTo: '2026-11-17' },
    set: { label: 'Lunch (CSR admin, to 15 Nov)', effectiveTo: CSR_NEW_RATE_FROM },
    why: 'Same boundary as the pay row it follows',
  },
  {
    // THE DOUBLE CHARGE. A browser holding this row open-ended was billed the
    // PHP6,000 estimate AND the PHP5,131.99 actual in the same month, because
    // the replacement arrived as a new key and nothing ever closed the old one.
    key: 'electricity',
    was: { rate: 600000, effectiveTo: null },
    set: {
      label: 'Electricity (Meralco, estimated to Oct)',
      effectiveTo: '2026-11-01',
      detail: 'The monthly Meralco bill, pro-rated across the period',
    },
    why: 'Closes the PHP6,000 estimate at 31 Oct so the real bill does not stack on top of it',
  },

  // THE SAME DOUBLE CHARGE, CAUGHT BEFORE IT HAPPENED. The three software
  // rows shipped open-ended on 10 December at the forward run rate. The
  // second bank export then showed November cost PHP3,374 more than that run
  // rate, so each November row is restated at the measured figure and CLOSED
  // at 1 December, and a `-dec` row opens beside it. Without these three
  // corrections a browser that already holds the open-ended rows would be
  // billed both from December on — exactly how the Meralco estimate went
  // wrong one commit earlier.
  {
    key: 'software-botcake',
    was: { rate: 462665, effectiveTo: null },
    set: {
      label: 'Botcake (Nov, measured)',
      rate: Math.round((523542 * DAYS_PER_MONTH) / 30),
      assumed: false,
      effectiveTo: '2026-12-01',
      detail: 'Eight charges on UnionBank ...4912 in November: three on the 8th, two on the 27th, three on the 30th',
    },
    why: 'November actually cost PHP5,235.42 of Botcake, not the PHP4,626.65 forward rate',
  },
  {
    key: 'software-pancake',
    was: { rate: 158000, effectiveTo: null },
    set: {
      label: 'Pancake POS (Nov, measured)',
      rate: Math.round((402000 * DAYS_PER_MONTH) / 30),
      assumed: false,
      effectiveTo: '2026-12-01',
      detail: 'Two charges on UnionBank ...4912 in November: PHP2,440.00 on the 8th and PHP1,580.00 on the 17th',
    },
    why: 'Pancake billed twice in November, PHP4,020.00, not once at PHP1,580.00',
  },
  {
    key: 'software-claude',
    was: { rate: 148717, effectiveTo: null },
    set: {
      label: 'Claude subscription (Nov, measured)',
      assumed: false,
      rate: Math.round((148717 * DAYS_PER_MONTH) / 30),
      effectiveTo: '2026-12-01',
      detail: 'PHP1,487.17 charged 16 Nov 2026 on UnionBank ...4912',
    },
    why: 'Closes the open-ended row so the December one does not stack on it',
  },
]

export interface ExpenseCharge extends OperatingExpense {
  /** Days, bottles, or fraction of a month — whatever the basis is counted in. */
  quantity: number
  quantityLabel: string
  amount: number
}

/**
 * Drops superseded rows before anything is priced.
 *
 * A retired row is kept on the list so an older figure can still be explained,
 * but charging it alongside its replacement bills the same person twice. Every
 * pricing entry point goes through here for that reason.
 */
export function activeExpenses(
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
): OperatingExpense[] {
  return expenses.filter((e) => !e.retired)
}

/**
 * Prices the expense list against one statement period.
 *
 * `bottlesFulfilled` must count every bottle that was PACKED, not every bottle
 * that was paid for. A parcel that comes back was picked, packed and handled
 * exactly like one that landed — the warehouse work happened either way, and
 * charging fulfilment only on delivered bottles would quietly make returns look
 * cheaper than they are.
 */
export function chargeOperatingExpenses(
  days: number,
  bottlesFulfilled: number,
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
  /** The period being costed, needed for rates that start or stop part-way. */
  window?: { from: string; to: string },
): ExpenseCharge[] {
  return activeExpenses(expenses).map((e) => {
    switch (e.basis) {
      case 'PER_DAY': {
        // A rate can start or end mid-period (a probationary wage that steps
        // up), and staff are not always paid seven days a week. Both have to
        // be handled or payroll is wrong by a large margin rather than a
        // rounding — a five-day week charged as seven overstates it by 40%.
        const span = overlapDays(days, window, e.effectiveFrom ?? null, e.effectiveTo ?? null)
        const perWeek = e.daysPerWeek ?? 7
        const worked = perWeek >= 7 ? span : Math.round((span * perWeek) / 7)
        const label =
          perWeek >= 7
            ? `${worked} days`
            : `${worked} working days of ${span} (${perWeek}/week)`
        return { ...e, quantity: worked, quantityLabel: label, amount: e.rate * worked }
      }
      case 'PER_BOTTLE':
        return {
          ...e,
          quantity: bottlesFulfilled,
          quantityLabel: `${bottlesFulfilled.toLocaleString('en-PH')} bottles packed`,
          amount: e.rate * bottlesFulfilled,
        }
      case 'PER_MONTH': {
        // Honours effectiveFrom/effectiveTo, which this branch used to ignore.
        //
        // PER_DAY had always clipped to the window; PER_MONTH simply divided
        // the whole period by 30, so a monthly cost that was closed and
        // replaced went on being charged for ever and its replacement was
        // charged alongside it. Nothing had exercised that path until the
        // Meralco estimate was closed at 31 October and the real bill started
        // on 1 November — at which point October was billed for BOTH, a
        // PHP5,226.83 overcharge in one month, and November for both again.
        const span = overlapDays(days, window, e.effectiveFrom ?? null, e.effectiveTo ?? null)
        const months = span / DAYS_PER_MONTH
        return {
          ...e,
          quantity: months,
          quantityLabel: `${months.toFixed(2)} of a month`,
          amount: Math.round(e.rate * months),
        }
      }
    }
  })
}

/** True where a rate is the one in force on `asOf`. `effectiveTo` is exclusive. */
export function inForceOn(e: OperatingExpense, asOf: string): boolean {
  if (e.effectiveFrom && asOf < e.effectiveFrom) return false
  if (e.effectiveTo && asOf >= e.effectiveTo) return false
  return true
}

/**
 * What one day costs before a single bottle is sold.
 *
 * `asOf` PICKS THE RATE, and leaving it out is why this was wrong. The
 * function summed every row that was not `retired`, which is not the same as
 * every row in force: a rate that is CLOSED and REPLACED stays on the list by
 * design, so that months costed at the old figure stay explainable. Summing
 * both charged the one-CSR row beside the two-CSR row that superseded it, and
 * the Meralco estimate beside the real bill that replaced it.
 *
 * It read PHP3,387.07 a day — PHP103,094 a month — against a November that
 * actually cost PHP65,117. A 58% overstatement, on a figure captioned "owed
 * before you sell a single bottle", which is the number you would use to
 * decide whether to keep trading at all.
 *
 * The same trap as the PER_MONTH branch of `chargeOperatingExpenses`, which
 * was fixed when the electricity estimate was closed. This path was not
 * exercised then because no PER_DAY row had yet been superseded; the CSR
 * change in November superseded one, and nothing caught it.
 */
export function fixedCostPerDay(
  expenses: OperatingExpense[] = OPERATING_EXPENSES,
  /** The day whose rates to price. Defaults to the last day rates are known for. */
  asOf: string = RATES_KNOWN_TO,
): number {
  return activeExpenses(expenses)
    .filter((e) => e.basis !== 'PER_BOTTLE')
    .filter((e) => inForceOn(e, asOf))
    .reduce(
      (t, e) =>
        t +
        (e.basis === 'PER_DAY'
          ? Math.round((e.rate * (e.daysPerWeek ?? 7)) / 7)
          : Math.round(e.rate / DAYS_PER_MONTH)),
      0,
    )
}

/**
 * Days of a period that a rate's effective window covers.
 *
 * Without a window to compare against, a dated rate cannot be apportioned, so
 * it applies to the whole period — the same behaviour as before dates existed.
 */
function overlapDays(
  days: number,
  window: { from: string; to: string } | undefined,
  from: string | null,
  to: string | null,
): number {
  if (!window || (!from && !to)) return days
  const start = from && from > window.from ? from : window.from

  // `effectiveTo` is EXCLUSIVE: it is the day the rate stops applying, which
  // every row in this file writes as the day its replacement starts
  // (`effectiveTo: CSR_NEW_RATE_FROM` beside `effectiveFrom:
  // CSR_NEW_RATE_FROM`). It used to be treated as inclusive, so the boundary
  // day was billed on BOTH rows — one day of CSR pay, one of CSR lunch and a
  // slice of electricity, every time a rate changed. Subtracting a day here
  // is what makes "closed on the 17th" and "starts on the 17th" add up to one
  // continuous run rather than one overlapping day.
  const endExclusive = to != null && to < window.to
    ? new Date(Date.parse(to) - 86400000).toISOString().slice(0, 10)
    : window.to
  if (endExclusive < start) return 0
  return Math.min(days, Math.round((Date.parse(endExclusive) - Date.parse(start)) / 86400000) + 1)
}

/** The part of the bill that grows with each bottle packed. */
export function variableCostPerBottle(expenses: OperatingExpense[] = OPERATING_EXPENSES): number {
  return activeExpenses(expenses)
    .filter((e) => e.basis === 'PER_BOTTLE')
    .reduce((t, e) => t + e.rate, 0)
}

/**
 * Writes any expense the database has never seen. Run once, at startup.
 *
 * Seeding deliberately does NOT happen from the page. Writing to a table while
 * a live query on that same table is being set up races the subscription and
 * throws inside Dexie's notifier — the page rendered, then died. Seeding at
 * startup means the table is settled before anything subscribes to it.
 *
 * It only ever ADDS a key it has not seen. An expense the user has edited keeps
 * their figure: the constants above are a starting point, not the truth.
 */
export async function seedOperatingExpenses(): Promise<void> {
  const { jntVipDb } = await import('./db')
  const existing = await jntVipDb.operatingExpenses.toArray()
  const seen = new Set(existing.map((r) => r.key))

  // The old blended 'support' row is superseded by the per-person payroll
  // rows. Retire it rather than delete it — a period already costed with it
  // was costed correctly at the time — but it must not stay active alongside
  // the replacements, or payroll is charged twice.
  const superseded = existing.find((r) => r.key === 'support' && r.active)
  if (superseded && OPERATING_EXPENSES.some((e) => e.key === 'staff-marcian')) {
    await jntVipDb.operatingExpenses.update(superseded.id!, {
      active: false,
      detail: 'Replaced by the per-person payroll rows',
      updatedAt: new Date().toISOString(),
    })
  }

  // Same again for the two inferred CSR rates, now that the rate has been
  // stated outright. Left active they would charge PHP500-700 a day on top of
  // the stated PHP550 — one person, billed twice or three times over.
  if (OPERATING_EXPENSES.some((e) => e.key === 'staff-csr-stated')) {
    for (const key of ['staff-csr-probation', 'staff-csr']) {
      const row = existing.find((r) => r.key === key && r.active)
      if (row) {
        await jntVipDb.operatingExpenses.update(row.id!, {
          active: false,
          detail: 'Inferred rate, superseded by the stated PHP550 a day',
          updatedAt: new Date().toISOString(),
        })
      }
    }
  }

  // Corrections to rows this browser already holds. See EXPENSE_CORRECTIONS:
  // every one is guarded on the value it is replacing, so an owner-edited rate
  // survives and only an untouched seeded figure is moved.
  for (const c of EXPENSE_CORRECTIONS) {
    const row = existing.find((r) => r.key === c.key)
    if (!row?.id) continue
    const untouched = Object.entries(c.was).every(
      ([k, v]) => (row as unknown as Record<string, unknown>)[k] === v,
    )
    if (!untouched) continue
    await jntVipDb.operatingExpenses.update(row.id, {
      ...c.set,
      updatedAt: new Date().toISOString(),
    })
  }

  const missing = OPERATING_EXPENSES.filter((e) => !seen.has(e.key))
  if (missing.length === 0) return
  await jntVipDb.operatingExpenses.bulkAdd(
    missing.map((e) => ({
      key: e.key,
      label: e.label,
      basis: e.basis,
      rate: e.rate,
      detail: e.detail,
      active: !e.retired,
      assumed: e.assumed ?? false,
      daysPerWeek: e.daysPerWeek,
      effectiveFrom: e.effectiveFrom ?? null,
      effectiveTo: e.effectiveTo ?? null,
      updatedAt: new Date().toISOString(),
    })),
  )
}

/** Stored rows to the shape the P&L consumes. Pure — safe inside a render. */
export function toOperatingExpenses(
  rows: {
    key: string
    label: string
    basis: ExpenseBasis
    rate: number
    detail: string
    active: boolean
    assumed: boolean
    daysPerWeek?: number
    effectiveFrom?: string | null
    effectiveTo?: string | null
  }[],
): OperatingExpense[] {
  return rows
    .filter((r) => r.active)
    .map((r) => ({
      key: r.key,
      label: r.label,
      basis: r.basis,
      rate: r.rate,
      detail: r.detail,
      assumed: r.assumed,
      daysPerWeek: r.daysPerWeek,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo,
    }))
}
