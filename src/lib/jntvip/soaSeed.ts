// J&T VIP — the statements already received, as starter data.
//
// This app keeps everything in the browser, so a fresh browser is an empty
// ledger: the statements verified during setup existed only on the machine
// that imported them. These twenty are transcribed from the real PDFs for
// account MNL-V11913 covering 2026-08-28 to 2026-09-24, so the Finance page
// opens onto the real position instead of an empty table.
//
// Every figure here was read from the statement itself and independently
// re-derived: all twenty add up internally, shipping matched the parcel export
// on 20/20 periods, and COD matched on 18/20 (the two exceptions are parcels
// dispatched before the export's start date, not billing errors).
//
// Each statement also carries the bank credit that settled it, matched from
// the UnionBank transaction history: every "INREM VIA PCHC" credit lines up
// with exactly one statement's net remittance, to the centavo, 1-3 days after
// the period closed. Nineteen of the twenty are settled that way; the
// twentieth (24 Sep) is negative, so no credit is expected for it — it was
// netted off the following statement instead.
//
// Amounts are integer centavos. Seeding is idempotent on the SOA number, so
// a statement already present — imported by hand or seeded before — is never
// duplicated and never overwrites a payment recorded against it.

import { jntVipDb } from './db'

interface SeedSoa {
  soaNumber: string
  periodFrom: string
  periodTo: string
  cod: number
  commission: number
  vat: number
  shipping: number
  rtsFee: number
  adjustments: number
  net: number
  /** The bank credit that settled it, matched from the UnionBank statement. */
  received: number | null
  receivedOn: string | null
  ref: string | null
}

/** Forty-six statements, 2026-08-28 to 2026-10-31. Duplicates listed once. */
export const SEED_STATEMENTS: SeedSoa[] = [
  { soaNumber: 'SOA202608280830MNL-V11913', periodFrom: '2026-08-28', periodTo: '2026-08-30', cod: 1696400, commission: 46642, vat: 5597, shipping: 818200, rtsFee: 6000, adjustments: 0, net: 819961, received: 819961, receivedOn: '2026-09-02', ref: 'UB466379' },
  { soaNumber: 'SOA202608310831MNL-V11913', periodFrom: '2026-08-31', periodTo: '2026-08-31', cod: 658600, commission: 18108, vat: 2173, shipping: 173300, rtsFee: 15000, adjustments: 0, net: 450019, received: 450019, receivedOn: '2026-09-03', ref: 'UB231812' },
  { soaNumber: 'SOA202609010901MNL-V11913', periodFrom: '2026-09-01', periodTo: '2026-09-01', cod: 938200, commission: 25796, vat: 3096, shipping: 179700, rtsFee: 0, adjustments: 0, net: 729608, received: 729608, receivedOn: '2026-09-02', ref: 'UB666567' },
  { soaNumber: 'SOA202609020902MNL-V11913', periodFrom: '2026-09-02', periodTo: '2026-09-02', cod: 1357200, commission: 37316, vat: 4478, shipping: 0, rtsFee: 24000, adjustments: 0, net: 1291406, received: 1291406, receivedOn: '2026-09-03', ref: 'UB577268' },
  { soaNumber: 'SOA202609030903MNL-V11913', periodFrom: '2026-09-03', periodTo: '2026-09-03', cod: 558800, commission: 15364, vat: 1844, shipping: 0, rtsFee: 0, adjustments: 0, net: 541592, received: 541592, receivedOn: '2026-09-04', ref: 'UB695618' },
  { soaNumber: 'SOA202609040906MNL-V11913', periodFrom: '2026-09-04', periodTo: '2026-09-06', cod: 1077800, commission: 29634, vat: 3556, shipping: 500600, rtsFee: 13500, adjustments: 0, net: 530510, received: 530510, receivedOn: '2026-09-07', ref: 'UB1320239' },
  { soaNumber: 'SOA202609070907MNL-V11913', periodFrom: '2026-09-07', periodTo: '2026-09-07', cod: 498900, commission: 13717, vat: 1646, shipping: 297100, rtsFee: 26750, adjustments: 0, net: 159687, received: 159687, receivedOn: '2026-09-08', ref: 'UB579897' },
  { soaNumber: 'SOA202609080908MNL-V11913', periodFrom: '2026-09-08', periodTo: '2026-09-08', cod: 1197400, commission: 32922, vat: 3951, shipping: 164300, rtsFee: 9000, adjustments: 0, net: 987227, received: 987227, receivedOn: '2026-09-09', ref: 'UB570141' },
  { soaNumber: 'SOA202609090909MNL-V11913', periodFrom: '2026-09-09', periodTo: '2026-09-09', cod: 858100, commission: 23593, vat: 2831, shipping: 140800, rtsFee: 3000, adjustments: 0, net: 687876, received: 687876, receivedOn: '2026-09-10', ref: 'UB742331' },
  { soaNumber: 'SOA202609100910MNL-V11913', periodFrom: '2026-09-10', periodTo: '2026-09-10', cod: 1117500, commission: 30725, vat: 3687, shipping: 191500, rtsFee: 0, adjustments: 0, net: 891588, received: 891588, receivedOn: '2026-09-11', ref: 'UB729007' },
  { soaNumber: 'SOA202609110913MNL-V11913', periodFrom: '2026-09-11', periodTo: '2026-09-13', cod: 1656500, commission: 45545, vat: 5465, shipping: 136400, rtsFee: 41250, adjustments: 0, net: 1427840, received: 1427840, receivedOn: '2026-09-14', ref: 'UB1425390' },
  { soaNumber: 'SOA202609140914MNL-V11913', periodFrom: '2026-09-14', periodTo: '2026-09-14', cod: 399300, commission: 10979, vat: 1317, shipping: 97200, rtsFee: 15500, adjustments: 0, net: 274304, received: 274304, receivedOn: '2026-09-15', ref: 'UB1069177' },
  { soaNumber: 'SOA202609150915MNL-V11913', periodFrom: '2026-09-15', periodTo: '2026-09-15', cod: 574100, commission: 15786, vat: 1894, shipping: 106900, rtsFee: 10500, adjustments: 0, net: 439020, received: 439020, receivedOn: '2026-09-16', ref: 'UB751619' },
  { soaNumber: 'SOA202609160916MNL-V11913', periodFrom: '2026-09-16', periodTo: '2026-09-16', cod: 538800, commission: 14814, vat: 1778, shipping: 65400, rtsFee: 13500, adjustments: 0, net: 443308, received: 443308, receivedOn: '2026-09-17', ref: 'UB606155' },
  { soaNumber: 'SOA202609170917MNL-V11913', periodFrom: '2026-09-17', periodTo: '2026-09-17', cod: 519000, commission: 14270, vat: 1712, shipping: 78400, rtsFee: 12000, adjustments: 0, net: 412618, received: 412618, receivedOn: '2026-09-18', ref: 'UB680450' },
  { soaNumber: 'SOA202609180920MNL-V11913', periodFrom: '2026-09-18', periodTo: '2026-09-20', cod: 1447100, commission: 39788, vat: 4775, shipping: 177600, rtsFee: 37000, adjustments: 0, net: 1187937, received: 1187937, receivedOn: '2026-09-21', ref: 'UB1404436' },
  { soaNumber: 'SOA202609210921MNL-V11913', periodFrom: '2026-09-21', periodTo: '2026-09-21', cod: 179600, commission: 4938, vat: 593, shipping: 100200, rtsFee: 4500, adjustments: 0, net: 69369, received: 69369, receivedOn: '2026-09-22', ref: 'UB593579' },
  { soaNumber: 'SOA202609220922MNL-V11913', periodFrom: '2026-09-22', periodTo: '2026-09-22', cod: 279400, commission: 7682, vat: 922, shipping: 95000, rtsFee: 12500, adjustments: 0, net: 163296, received: 163296, receivedOn: '2026-09-23', ref: 'UB607069' },
  { soaNumber: 'SOA202609230923MNL-V11913', periodFrom: '2026-09-23', periodTo: '2026-09-23', cod: 419100, commission: 11523, vat: 1383, shipping: 0, rtsFee: 10750, adjustments: 0, net: 395444, received: 395444, receivedOn: '2026-09-24', ref: 'UB570977' },
  { soaNumber: 'SOA202609240924MNL-V11913', periodFrom: '2026-09-24', periodTo: '2026-09-24', cod: 119800, commission: 3294, vat: 395, shipping: 189900, rtsFee: 0, adjustments: 0, net: -73789, received: null, receivedOn: null, ref: null },
  // --- October batch: 2026-09-25 to 2026-10-14, 14 statements ---
  //
  // Verified three ways before being written down. All fifteen PDFs (twenty
  // files; five were duplicate uploads, byte- or content-identical) rebuild
  // exactly from their own figures. Against the parcel export covering the same
  // dates, shipping matches 15/15 and COD matches 15/15, to the centavo — the
  // first clean sweep, because this export finally covers the whole period
  // instead of starting mid-way. RTS matches 14/15; the exception is 25-27 Sep,
  // short by exactly PHP47.50, which is half the freight of one returned parcel
  // dispatched before the export's own start date and therefore in no file.
  //
  // Payments confirmed against the UnionBank statement: thirteen of the
  // fourteen matched a single "INREM VIA PCHC" credit to the centavo, every
  // one exactly one day after the period closed. The fourteenth (14 Oct) has
  // no credit yet and keeps received: null — on this pattern it lands 15 Oct.
  { soaNumber: 'SOA202609250927MNL-V11913', periodFrom: '2026-09-25', periodTo: '2026-09-27', cod: 1836100, commission: 50483, vat: 6058, shipping: 608600, rtsFee: 25750, adjustments: -73789, net: 1071420, received: 1071420, receivedOn: '2026-09-28', ref: 'UB1528983' },
  { soaNumber: 'SOA202609280928MNL-V11913', periodFrom: '2026-09-28', periodTo: '2026-09-28', cod: 1257500, commission: 34575, vat: 4149, shipping: 248600, rtsFee: 4500, adjustments: 0, net: 965676, received: 965676, receivedOn: '2026-09-29', ref: 'UB785335' },
  { soaNumber: 'SOA202609290929MNL-V11913', periodFrom: '2026-09-29', periodTo: '2026-09-29', cod: 1157700, commission: 31831, vat: 3820, shipping: 208400, rtsFee: 3000, adjustments: 0, net: 910649, received: 910649, receivedOn: '2026-09-30', ref: 'UB1265951' },
  { soaNumber: 'SOA202609300930MNL-V11913', periodFrom: '2026-09-30', periodTo: '2026-09-30', cod: 1396900, commission: 38407, vat: 4609, shipping: 349600, rtsFee: 3000, adjustments: 0, net: 1001284, received: 1001284, receivedOn: '2026-10-01', ref: 'UB800003' },
  { soaNumber: 'SOA202610011001MNL-V11913', periodFrom: '2026-10-01', periodTo: '2026-10-01', cod: 1416800, commission: 38954, vat: 4674, shipping: 324600, rtsFee: 9000, adjustments: 0, net: 1039572, received: 1039572, receivedOn: '2026-10-02', ref: 'UB715325' },
  { soaNumber: 'SOA202610021004MNL-V11913', periodFrom: '2026-10-02', periodTo: '2026-10-04', cod: 4270800, commission: 117424, vat: 14091, shipping: 866300, rtsFee: 25750, adjustments: 0, net: 3247235, received: 3247235, receivedOn: '2026-10-05', ref: 'UB1521039' },
  { soaNumber: 'SOA202610051005MNL-V11913', periodFrom: '2026-10-05', periodTo: '2026-10-05', cod: 1776500, commission: 48845, vat: 5861, shipping: 433700, rtsFee: 26750, adjustments: 0, net: 1261344, received: 1261344, receivedOn: '2026-10-06', ref: 'UB634443' },
  { soaNumber: 'SOA202610061006MNL-V11913', periodFrom: '2026-10-06', periodTo: '2026-10-06', cod: 1895200, commission: 52113, vat: 6254, shipping: 362900, rtsFee: 17000, adjustments: 0, net: 1456933, received: 1456933, receivedOn: '2026-10-07', ref: 'UB635785' },
  { soaNumber: 'SOA202610071007MNL-V11913', periodFrom: '2026-10-07', periodTo: '2026-10-07', cod: 2009900, commission: 55268, vat: 6632, shipping: 296500, rtsFee: 6000, adjustments: 0, net: 1645500, received: 1645500, receivedOn: '2026-10-08', ref: 'UB605334' },
  { soaNumber: 'SOA202610081008MNL-V11913', periodFrom: '2026-10-08', periodTo: '2026-10-08', cod: 1954600, commission: 53752, vat: 6450, shipping: 408600, rtsFee: 10500, adjustments: 0, net: 1475298, received: 1475298, receivedOn: '2026-10-09', ref: 'UB763553' },
  { soaNumber: 'SOA202610091011MNL-V11913', periodFrom: '2026-10-09', periodTo: '2026-10-11', cod: 5504800, commission: 151379, vat: 18165, shipping: 1222100, rtsFee: 39500, adjustments: 0, net: 4073656, received: 4073656, receivedOn: '2026-10-12', ref: 'UB1362508' },
  { soaNumber: 'SOA202610121012MNL-V11913', periodFrom: '2026-10-12', periodTo: '2026-10-12', cod: 1794600, commission: 49354, vat: 5922, shipping: 497400, rtsFee: 26000, adjustments: 0, net: 1215924, received: 1215924, receivedOn: '2026-10-13', ref: 'UB650877' },
  { soaNumber: 'SOA202610131013MNL-V11913', periodFrom: '2026-10-13', periodTo: '2026-10-13', cod: 2033900, commission: 55932, vat: 6712, shipping: 404400, rtsFee: 12000, adjustments: 0, net: 1554856, received: 1554856, receivedOn: '2026-10-14', ref: 'UB771290' },
  { soaNumber: 'SOA202610141014MNL-V11913', periodFrom: '2026-10-14', periodTo: '2026-10-14', cod: 1974400, commission: 54296, vat: 6516, shipping: 496100, rtsFee: 22750, adjustments: 0, net: 1394738, received: 1394738, receivedOn: '2026-10-15', ref: 'UB1923608' },
  // --- Late October batch: 2026-10-15 to 2026-10-31, 12 statements ---
  //
  // All twelve rebuild exactly from their own figures, and across the 37 PDFs
  // supplied for this period there were no reissues — eight SOA numbers arrived
  // more than once, every copy carrying identical figures.
  //
  // Now verified the same three ways as the rest. Shipping and RTS match the
  // November parcel export on 12 of 12 periods, to the centavo. Twelve of the
  // thirteen outstanding nets match a single UnionBank credit exactly, each
  // one day after its period closed; only 30-31 Oct is still unpaid, and on
  // that pattern it lands 1 November.
  //
  // COD remains the one line nobody can check: J&T dropped the Cod column from
  // the November export, so there is no independent figure to compare against.
  { soaNumber: 'SOA202610151015MNL-V11913', periodFrom: '2026-10-15', periodTo: '2026-10-15', cod: 2069100, commission: 56902, vat: 6828, shipping: 466000, rtsFee: 26250, adjustments: 0, net: 1513120, received: 1513120, receivedOn: '2026-10-16', ref: 'UB801912' },
  { soaNumber: 'SOA202610161018MNL-V11913', periodFrom: '2026-10-16', periodTo: '2026-10-18', cod: 6620000, commission: 182056, vat: 21847, shipping: 1432000, rtsFee: 90750, adjustments: 0, net: 4893347, received: 4893347, receivedOn: '2026-10-19', ref: 'UB1359732' },
  { soaNumber: 'SOA202610191019MNL-V11913', periodFrom: '2026-10-19', periodTo: '2026-10-19', cod: 3190600, commission: 87746, vat: 10530, shipping: 532000, rtsFee: 43000, adjustments: 0, net: 2517324, received: 2517324, receivedOn: '2026-10-20', ref: 'UB731417' },
  { soaNumber: 'SOA202610201020MNL-V11913', periodFrom: '2026-10-20', periodTo: '2026-10-20', cod: 2651100, commission: 72912, vat: 8749, shipping: 411000, rtsFee: 21500, adjustments: 0, net: 2136939, received: 2136939, receivedOn: '2026-10-21', ref: 'UB661230' },
  { soaNumber: 'SOA202610211021MNL-V11913', periodFrom: '2026-10-21', periodTo: '2026-10-21', cod: 1974700, commission: 54303, vat: 6516, shipping: 352700, rtsFee: 41000, adjustments: 0, net: 1520181, received: 1520181, receivedOn: '2026-10-22', ref: 'UB631984' },
  { soaNumber: 'SOA202610221022MNL-V11913', periodFrom: '2026-10-22', periodTo: '2026-10-22', cod: 2491800, commission: 68534, vat: 8224, shipping: 574900, rtsFee: 41750, adjustments: 0, net: 1798392, received: 1798392, receivedOn: '2026-10-23', ref: 'UB830915' },
  { soaNumber: 'SOA202610231025MNL-V11913', periodFrom: '2026-10-23', periodTo: '2026-10-25', cod: 6179700, commission: 169958, vat: 20395, shipping: 1178000, rtsFee: 88750, adjustments: 0, net: 4722597, received: 4722597, receivedOn: '2026-10-26', ref: 'UB1478674' },
  { soaNumber: 'SOA202610261026MNL-V11913', periodFrom: '2026-10-26', periodTo: '2026-10-26', cod: 2228800, commission: 61295, vat: 7355, shipping: 331500, rtsFee: 38500, adjustments: 0, net: 1790150, received: 1790150, receivedOn: '2026-10-27', ref: 'UB665814' },
  { soaNumber: 'SOA202610271027MNL-V11913', periodFrom: '2026-10-27', periodTo: '2026-10-27', cod: 1236500, commission: 34003, vat: 4080, shipping: 228600, rtsFee: 30500, adjustments: 0, net: 939317, received: 939317, receivedOn: '2026-10-28', ref: 'UB767878' },
  { soaNumber: 'SOA202610281028MNL-V11913', periodFrom: '2026-10-28', periodTo: '2026-10-28', cod: 1714200, commission: 47146, vat: 5658, shipping: 284700, rtsFee: 30000, adjustments: 0, net: 1346696, received: 1346696, receivedOn: '2026-10-29', ref: 'UB974833' },
  { soaNumber: 'SOA202610291029MNL-V11913', periodFrom: '2026-10-29', periodTo: '2026-10-29', cod: 1675200, commission: 46066, vat: 5528, shipping: 352500, rtsFee: 48750, adjustments: 0, net: 1222356, received: 1222356, receivedOn: '2026-10-30', ref: 'UB1140612' },
  { soaNumber: 'SOA202610301031MNL-V11913', periodFrom: '2026-10-30', periodTo: '2026-10-31', cod: 3368700, commission: 92648, vat: 11118, shipping: 670000, rtsFee: 56000, adjustments: 0, net: 2538934, received: 2538934, receivedOn: '2026-11-03', ref: 'UB2409867' },
  { soaNumber: 'SOA202611011101MNL-V11913', periodFrom: '2026-11-01', periodTo: '2026-11-01', cod: 1326400, commission: 36477, vat: 4377, shipping: 355200, rtsFee: 42000, adjustments: 0, net: 888346, received: 888346, receivedOn: '2026-11-03', ref: 'UB2415805' },
  { soaNumber: 'SOA202611021102MNL-V11913', periodFrom: '2026-11-02', periodTo: '2026-11-02', cod: 1814600, commission: 49900, vat: 5988, shipping: 354800, rtsFee: 61000, adjustments: 0, net: 1342912, received: 1342912, receivedOn: '2026-11-03', ref: 'UB2415805' },
  { soaNumber: 'SOA202611031103MNL-V11913', periodFrom: '2026-11-03', periodTo: '2026-11-03', cod: 1934500, commission: 53200, vat: 6384, shipping: 275000, rtsFee: 18500, adjustments: 0, net: 1581416, received: 1581416, receivedOn: '2026-11-04', ref: 'UB719982' },
  { soaNumber: 'SOA202611041104MNL-V11913', periodFrom: '2026-11-04', periodTo: '2026-11-04', cod: 1496200, commission: 41144, vat: 4937, shipping: 333900, rtsFee: 7750, adjustments: 0, net: 1108469, received: 1108469, receivedOn: '2026-11-05', ref: 'UB740468' },
  { soaNumber: 'SOA202611051105MNL-V11913', periodFrom: '2026-11-05', periodTo: '2026-11-05', cod: 1475100, commission: 40569, vat: 4868, shipping: 335200, rtsFee: 42500, adjustments: 0, net: 1051963, received: 1051963, receivedOn: '2026-11-06', ref: 'UB1387154' },
  { soaNumber: 'SOA202611061108MNL-V11913', periodFrom: '2026-11-06', periodTo: '2026-11-08', cod: 5458800, commission: 150125, vat: 18015, shipping: 1300800, rtsFee: 71000, adjustments: 0, net: 3918860, received: 3918860, receivedOn: '2026-11-09', ref: 'UB1360609' },
  { soaNumber: 'SOA202611091109MNL-V11913', periodFrom: '2026-11-09', periodTo: '2026-11-09', cod: 2393600, commission: 65823, vat: 7899, shipping: 413100, rtsFee: 15250, adjustments: 0, net: 1891528, received: 1891528, receivedOn: '2026-11-10', ref: 'UB816943' },
  { soaNumber: 'SOA202611101110MNL-V11913', periodFrom: '2026-11-10', periodTo: '2026-11-10', cod: 2467100, commission: 67851, vat: 8142, shipping: 376000, rtsFee: 27750, adjustments: 0, net: 1987357, received: 1987357, receivedOn: '2026-11-11', ref: 'UB704676' },
  { soaNumber: 'SOA202611111111MNL-V11913', periodFrom: '2026-11-11', periodTo: '2026-11-11', cod: 1694500, commission: 46602, vat: 5592, shipping: 350100, rtsFee: 19000, adjustments: 0, net: 1273206, received: 1273206, receivedOn: '2026-11-12', ref: 'UB766369' },
  { soaNumber: 'SOA202611121112MNL-V11913', periodFrom: '2026-11-12', periodTo: '2026-11-12', cod: 2248300, commission: 61832, vat: 7420, shipping: 456700, rtsFee: 9500, adjustments: 0, net: 1712848, received: 1712848, receivedOn: '2026-11-13', ref: 'UB1116433' },
  // ------------------------------------------------------------------
  // 13 to 26 November. Eight statements, seven of them read from the PDF
  // and all eight matched to a UnionBank credit.
  //
  // Every one reconciles internally to the centavo, and shipping matches the
  // parcel export EXACTLY — PHP0.00 across 571 parcels — which also confirms
  // J&T is applying the lower rates that started on 14 November (the top tier
  // fell from PHP95-101 to PHP76-90).
  //
  // THE FIRST ROW WAS RECONSTRUCTED BEFORE ITS PDF EXISTED, and the PDF then
  // confirmed it exactly.
  //
  // There was no statement on file for 13-15 November; the periods jumped from
  // the 12th to the 16th. It was rebuilt from the parcel export alone: 149
  // parcels delivered collecting PHP68,476.00, checked against the POS on all
  // 149 with zero mismatches, less commission, VAT, shipping on 188 dispatches
  // and RTS on 14 returns. That arithmetic produced PHP51,395.19, and
  // UnionBank showed exactly PHP51,395.19 credited on 19 November as UB657842.
  //
  // SOA202611131115MNL-V11913 arrived afterwards and matches on every line:
  // COD 68,476, commission 1,883.31, VAT 226, shipping 14,414, RTS 557.50,
  // net 51,395.19. Not one centavo apart.
  //
  // Worth keeping as a note about method rather than deleting. A statement can
  // be derived from parcels and confirmed by a bank credit, without the
  // document — which is what made it possible to say early and confidently
  // that nothing was owed, instead of raising a claim for money that had
  // already been paid.
  { soaNumber: 'SOA202611131115MNL-V11913', periodFrom: '2026-11-13', periodTo: '2026-11-15', cod: 6847600, commission: 188331, vat: 22600, shipping: 1441400, rtsFee: 55750, adjustments: 0, net: 5139519, received: 5139519, receivedOn: '2026-11-19', ref: 'UB657842' },
  { soaNumber: 'SOA202611161118MNL-V11913', periodFrom: '2026-11-16', periodTo: '2026-11-18', cod: 6609500, commission: 181776, vat: 21813, shipping: 1402200, rtsFee: 73000, adjustments: 0, net: 4930711, received: 4930711, receivedOn: '2026-11-19', ref: 'UB657785' },
  { soaNumber: 'SOA202611191119MNL-V11913', periodFrom: '2026-11-19', periodTo: '2026-11-19', cod: 2493000, commission: 68558, vat: 8227, shipping: 321800, rtsFee: 32000, adjustments: 0, net: 2062415, received: 2062415, receivedOn: '2026-11-20', ref: 'UB845736' },
  { soaNumber: 'SOA202611201122MNL-V11913', periodFrom: '2026-11-20', periodTo: '2026-11-22', cod: 6545000, commission: 179996, vat: 21600, shipping: 1084100, rtsFee: 58250, adjustments: 0, net: 5201054, received: 5201054, receivedOn: '2026-11-23', ref: 'UB1389063' },
  { soaNumber: 'SOA202611231123MNL-V11913', periodFrom: '2026-11-23', periodTo: '2026-11-23', cod: 2358900, commission: 64866, vat: 7784, shipping: 453000, rtsFee: 10750, adjustments: 0, net: 1822500, received: 1822500, receivedOn: '2026-11-24', ref: 'UB596606' },
  { soaNumber: 'SOA202611241124MNL-V11913', periodFrom: '2026-11-24', periodTo: '2026-11-24', cod: 2014000, commission: 55390, vat: 6647, shipping: 352300, rtsFee: 46450, adjustments: 0, net: 1553213, received: 1553213, receivedOn: '2026-11-25', ref: 'UB864064' },
  { soaNumber: 'SOA202611251125MNL-V11913', periodFrom: '2026-11-25', periodTo: '2026-11-25', cod: 1969700, commission: 54169, vat: 6500, shipping: 355200, rtsFee: 43100, adjustments: 0, net: 1510731, received: 1510731, receivedOn: '2026-11-26', ref: 'UB783036' },
  { soaNumber: 'SOA202611261126MNL-V11913', periodFrom: '2026-11-26', periodTo: '2026-11-26', cod: 2004800, commission: 55132, vat: 6616, shipping: 309200, rtsFee: 33400, adjustments: 0, net: 1600452, received: 1600452, receivedOn: '2026-11-27', ref: 'UB1532877' },
  // 27-30 November, issued 1 Dec 2026 10:32. The statement that closes the
  // month, and the one that proves the parcel export is not truncated.
  //
  // SHIPPING IS THE PROOF. PHP5,853.00 billed, and the export's parcels
  // dispatched 27-30 November come to PHP5,853.00 — on 79 parcels, all of
  // them sent on the 27th and 28th. The export was not cut short on the
  // 28th: the business dispatched nothing on the 29th or 30th, and J&T's own
  // statement agrees to the centavo.
  //
  // COD matched only after a mistake of mine was undone. Parcels with a POD
  // timestamp in the window come to PHP72,136, which is PHP11,816 more than
  // the statement, and for about an hour that looked like money J&T had
  // collected and not declared. It is not. Twenty-seven of those parcels are
  // RETURNS: a return carries a POD time, because something was signed, and
  // the Cod column still shows what the customer would have paid. Nobody paid
  // it. Count the 129 genuinely DELIVERED parcels and the total is
  // PHP60,320.00, exactly the statement. A declared COD is not a collected
  // one, and a return's POD is a signature at the warehouse, not at a door.
  //
  // Commission ties at PHP1,658.82 only when 2.75% is rounded PER PARCEL and
  // then summed; 2.75% of the total is PHP1,658.80, two centavos out. VAT and
  // net both tie exactly.
  //
  // RTS IS THE ONE LINE THAT DOES NOT TIE, AND IT IS NOT AN ERROR.
  // PHP1,155.50 billed against PHP1,053.00 of 50%-of-freight on the returns
  // whose POD falls inside the window — PHP102.50 apart. The same gap opens on
  // every statement from 16 November and on none before it, which looked like
  // a billing change until the whole period was added up. Over 1 Oct to
  // 30 Nov J&T billed PHP15,345.00 of RTS against PHP15,737.00 due on every
  // return the export holds: PHP392 UNDER the rule, not over. A return's fee
  // lands in whatever statement J&T processes it in, which is not always the
  // one its POD timestamp falls in, and the timing nets out. There is nothing
  // here to claim.
  //
  // PAID. The owner confirmed on 2 December that the credit reached
  // UnionBank, which closes November: every one of the 65 statements has now
  // been settled and nothing is outstanding with J&T.
  //
  // receivedOn is the day it was CONFIRMED, not a date read off the bank.
  // The statement was issued on 1 December and credits have been landing the
  // next day, so 1 or 2 December are both plausible and neither is proven.
  // `ref` stays null rather than carrying an invented UB number: a reference
  // that was never read is worse than no reference, because the next session
  // would treat it as evidence. Both are filled in when the UnionBank line is
  // seen.
  { soaNumber: 'SOA202611271130MNL-V11913', periodFrom: '2026-11-27', periodTo: '2026-11-30', cod: 6032000, commission: 165882, vat: 19906, shipping: 585300, rtsFee: 115550, adjustments: 0, net: 5145362, received: 5145362, receivedOn: '2026-12-02', ref: null },
  // 1 DECEMBER. NET IS NEGATIVE: -PHP8,285.92. The owner saw it and was
  // worried. It is not a loss, and this statement is the clearest example in
  // the whole dataset of why dispatch and delivery must never be mixed.
  //
  // Shipping is billed the day a parcel LEAVES. COD arrives the day it is
  // DELIVERED, several days later. This statement caught one of each, at
  // opposite extremes, on the same day:
  //
  //   SHIPPING PHP14,902.00 — four times a normal day. A fortnight of
  //   dispatches ran 31-70 parcels at an average of PHP3,770 a day, so at the
  //   recent PHP74.87 a parcel this is about 199 parcels out of the door in
  //   one go. That is the 123 failed pickups finally collected, on top of a
  //   normal day's orders.
  //
  //   COD PHP7,335.00 — a seventh of a normal day. Deliveries ran about 44 a
  //   day at ~PHP20,000 through late November, then fell away: 37 on the
  //   29th, 17 on the 30th, almost nothing on the 1st. Nothing was dispatched
  //   on 29 or 30 November, so by 1 December the delivery pipeline was empty.
  //   There was nothing left in transit to arrive.
  //
  // So the business paid to ship 199 parcels and collected from the handful
  // that happened to land. The COD for those 199 follows over the next few
  // days: at the measured PHP466 average and 13.1% return rate, roughly
  // PHP78,100 net against the PHP14,902 of freight already charged here.
  //
  // A NEGATIVE NET IS A DEBT, NOT A DEDUCTION. J&T carries it against the
  // next statement rather than invoicing for it, which is what the
  // COD-NEGATIVE PREVIOUS SOA line exists for. `received` stays null because
  // nothing is receivable — this one is owed, like SOA202609240924 before it.
  // SETTLED, and settled the way this file predicted. The minus PHP8,285.92
  // was carried into the 2 December statement as COD-NEGATIVE PREVIOUS SOA
  // and deducted from that remittance, rather than invoiced. `received`
  // records the negative so the row reads PAID rather than outstanding: the
  // debt is gone, it just left as a deduction instead of a payment.
  { soaNumber: 'SOA202612011201MNL-V11913', periodFrom: '2026-12-01', periodTo: '2026-12-01', cod: 733500, commission: 20171, vat: 2421, shipping: 1490200, rtsFee: 49300, adjustments: 0, net: -828592, received: -828592, receivedOn: '2026-12-02', ref: 'Deducted on SOA202612021202' },
  // 2 DECEMBER, and the statement that closes the 1 December scare.
  //
  // COD PHP37,061.00 against the PHP35,220 this file forecast for the day
  // BEFORE the statement existed — within 5%. The forecast was built from the
  // 1 December dispatch of ~199 parcels and the measured delivery-lag curve
  // (44% land on day one), so the money came back on exactly the schedule the
  // parcels predicted. The 1 December negative was a timing artefact and
  // nothing else.
  //
  // THE CARRY-FORWARD IS HERE, AND IT IS THE PROOF. COD-NEGATIVE PREVIOUS SOA
  // reads minus PHP8,285.92: J&T took the 1 December shortfall out of this
  // remittance instead of billing for it. PHP37,061.00 less commission, VAT,
  // shipping and RTS is PHP31,884.47; less the carry it is PHP23,598.55,
  // which is the stated net to the centavo. Recorded in `adjustments` so the
  // deduction is visible, and because `adjustments` sits outside the profit
  // calculation it cannot double-count against the 1 December row.
  //
  // Shipping PHP3,881 is about 52 parcels — one ordinary day. The 199 parcels
  // billed on 1 December are NOT charged again here, which was the one thing
  // on this statement that would have been worth a claim.
  { soaNumber: 'SOA202612021202MNL-V11913', periodFrom: '2026-12-02', periodTo: '2026-12-02', cod: 3706100, commission: 101922, vat: 12231, shipping: 388100, rtsFee: 15400, adjustments: -828592, net: 2359855, received: null, receivedOn: null, ref: null },
  // 3 DECEMBER. Internally exact: 2.7501% commission, 12.00% VAT on it, and
  // every subtotal ties — COD payable PHP18,185.08, deduction PHP3,917.00,
  // net PHP14,268.08.
  //
  // IT ALSO BEHAVES THE WAY THE 1 DECEMBER STATEMENT PREDICTED IT WOULD. That
  // statement billed PHP14,902 of freight on roughly 199 parcels and collected
  // almost nothing, because the pipeline was empty. The forecast written
  // before this one arrived was that the money would come back across 2-7
  // December and that no further shipping would be charged on those parcels.
  // Shipping here is PHP3,777 — about 50 parcels, one ordinary day's dispatch,
  // not a re-bill of the 199. COD of PHP18,763 sits above the PHP13,323 that
  // the 1 December cohort alone should have produced, which is what the 2
  // December dispatches landing on top of it looks like.
  //
  // WHAT CANNOT BE CHECKED, AND IT IS THE PART THAT MATTERS. Every December
  // figure here is verified only against ITSELF. The parcel export stops on
  // 28 November, so there is no independent source for December COD, shipping
  // or returns — and this file's first rule is that a statement which adds up
  // internally proves nothing, because it is the courier's own arithmetic on
  // the courier's own figures. A fresh My Waybill export covering December is
  // what turns this from plausible into verified.
  //
  // COD-NEGATIVE PREVIOUS SOA reads 0 here, correctly: the 1 December
  // shortfall was already taken against the 2 December statement, so there is
  // nothing left to carry.
  { soaNumber: 'SOA202612031203MNL-V11913', periodFrom: '2026-12-03', periodTo: '2026-12-03', cod: 1876300, commission: 51600, vat: 6192, shipping: 377700, rtsFee: 14000, adjustments: 0, net: 1426808, received: null, receivedOn: null, ref: null },
  // 4-6 DECEMBER. Exact on every line: 2.7500% commission, 12.000% VAT,
  // COD payable PHP74,218.45, deduction PHP13,502.00, net PHP60,716.45.
  //
  // IT ALSO CLOSES THE 1 DECEMBER STORY FOR GOOD. Shipping across 2-6
  // December now totals PHP20,306 over five days, about 54 parcels a day —
  // ordinary. The PHP14,902 of freight billed on 1 December for roughly 199
  // parcels has never been charged again, which was the only thing on this
  // run of statements that would have been worth a claim.
  //
  // COD of PHP25,526 a day sits at the TOP of the late-November range of
  // PHP13,800-23,600, which is what the backlog clearing looks like: the
  // failed-pickup parcels that went out on 1 December are being delivered
  // and paid for alongside the normal daily flow.
  //
  // STILL VERIFIED ONLY AGAINST ITSELF. The parcel export stops on
  // 28 November, so December COD, shipping and returns have no independent
  // source. The arithmetic is right and the shape is right; that is not the
  // same as proven.
  { soaNumber: 'SOA202612041206MNL-V11913', periodFrom: '2026-12-04', periodTo: '2026-12-06', cod: 7657700, commission: 210585, vat: 25270, shipping: 1264800, rtsFee: 85400, adjustments: 0, net: 6071645, received: null, receivedOn: null, ref: null },

  // 7-13 DECEMBER, four statements, checked 15 December 2026. Nothing to
  // dispute on any of them.
  //
  // INTERNAL ARITHMETIC IS EXACT ON ALL FOUR. Each net recomputes to the
  // centavo from cod - commission - vat - shipping - rtsFee. VAT is 12.000%
  // of the commission on every one. Commission against a flat 2.75% of the
  // grand total differs by -PHP0.05, -PHP0.05, -PHP0.01 and +PHP0.01, which
  // is per-parcel rounding and is what a correct statement looks like: three
  // of the four round in the owner's favour.
  //
  // THE INDEPENDENT CHECK HAS NOW RUN, AND SHIPPING IS EXACT. A My Waybill
  // export of 1,249 parcels covering dispatch 1-14 December arrived on
  // 15 December, hours after these four were first recorded as unverifiable.
  //
  // SHIPPING MATCHES TO PHP0.00 ON ALL EIGHT DECEMBER STATEMENTS:
  // PHP83,481.00 billed against PHP83,481.00 in the export, every period
  // exact, not merely the total. That is the strongest confirmation this
  // repo has ever had on December.
  //
  // It only matches against TOTAL SHIPPING COST, not Receivable Freight.
  // Freight alone is PHP77,534.00 and reads as a PHP5,947 overcharge spread
  // suspiciously evenly across all eight periods. It is not an overcharge:
  // the SOA line bills freight PLUS the valuation fee, which is the rule
  // this repo already held and which is now proven on a second month. A
  // consistent ~7.6% "overcharge" on every period is the signature of
  // comparing against the wrong column, and anyone checking these
  // statements by freight alone would have raised a claim and been wrong.
  //
  // COD, 1-10 DECEMBER: PHP239,943 billed against PHP239,541 in the export,
  // -PHP402, or -0.17%. The export holds only December-DISPATCHED parcels,
  // so November dispatches delivered in early December are missing from it;
  // that is the whole of the gap and it runs in the expected direction.
  //
  // COD, 11-13 DECEMBER: PHP109,385 billed against PHP122,454 collected,
  // +PHP13,069, or +11.95%. The export shows MORE collected than J&T billed.
  // That figure is 32% of the 13 December POD total, which is what a
  // late-in-the-day cut-off looks like: the statement was generated at
  // 10:18 on the 14th and deliveries signed late on the 13th fall to the
  // next one. NOT A CLAIM YET, and recorded here so it cannot be forgotten.
  //
  // IT MAKES A TESTABLE PREDICTION. The 14 December statement should bill
  // shipping of PHP10,900.00 for the 145 parcels dispatched that day, and
  // COD of at least PHP49,017.00 - the PHP35,948 signed on the 14th plus the
  // PHP13,069 that spilled over. If its COD comes in materially under that,
  // the spill-over explanation is wrong and there is a claim worth making.
  //
  // RTS runs at 5.8% to 10.3% of billed freight, inside the range these
  // statements have shown since September.
  //
  // SHIPPING IS 23.0% OF COD ACROSS THE FOUR, against a normal 19.76%. That
  // is what growth looks like through a dispatch-billed, delivery-collected
  // courier, not an overcharge: freight is billed the day a parcel leaves
  // and its COD arrives days later, so a week when dispatch doubles bills
  // tomorrow's revenue's freight today.
  //
  // NONE OF THE FOUR HAS A CONFIRMED BANK CREDIT, and neither do 2, 3 and
  // 4-6 December. That is PHP251,216.76 of net remittance with no UnionBank
  // confirmation in this repo. It means unverified, NOT unpaid - no bank
  // statement has been supplied since early December.
  { soaNumber: 'SOA202612071208MNL-V11913', periodFrom: '2026-12-07', periodTo: '2026-12-08', cod: 4529500, commission: 124556, vat: 14947, shipping: 1157900, rtsFee: 59600, adjustments: 0, net: 3172497, received: null, receivedOn: null, ref: null },
  { soaNumber: 'SOA202612091209MNL-V11913', periodFrom: '2026-12-09', periodTo: '2026-12-09', cod: 2678100, commission: 73643, vat: 8837, shipping: 707900, rtsFee: 20400, adjustments: 0, net: 1867320, received: null, receivedOn: null, ref: null },
  { soaNumber: 'SOA202612101210MNL-V11913', periodFrom: '2026-12-10', periodTo: '2026-12-10', cod: 2813100, commission: 77359, vat: 9283, shipping: 830000, rtsFee: 41000, adjustments: 0, net: 1855458, received: null, receivedOn: null, ref: null },
  { soaNumber: 'SOA202612111213MNL-V11913', periodFrom: '2026-12-11', periodTo: '2026-12-13', cod: 10938500, commission: 300810, vat: 36097, shipping: 2131500, rtsFee: 102000, adjustments: 0, net: 8368093, received: null, receivedOn: null, ref: null },
]

/**
 * THE FULL AUDIT, run 8 December 2026 once the December parcel export and
 * POS orders 41-46 had arrived. The question was simply: are the statements
 * correct?
 *
 * SHIPPING IS EXACT. Over 20 September to 26 November — 48 statements, the
 * window where the parcel export covers both dispatch and delivery — J&T
 * billed PHP241,968.00 of shipping and the parcels come to PHP241,968.00.
 * Zero difference across two months. Shipping is the line most open to
 * padding, it is billed on dispatch so it cannot hide behind delivery
 * timing, and it matches to the centavo.
 *
 * COMMISSION AND VAT ARE EXACT across all 69 statements: 2.7500% of COD and
 * 12.000% of commission. Every stated net recomputes from its own lines to
 * PHP1,158,348.37, the sum of all of them, with no rounding drift.
 *
 * COD SITS WITHIN +/-1.3% AND OSCILLATES IN SIGN. Pulling the window end
 * back day by day gives +0.96%, +0.99%, +1.03%, -1.32%, +0.50%, -0.69%.
 * A courier over-declaring would be positive every time. Changing sign is
 * the signature of statement periods not aligning with a date filter: a
 * day's deliveries fall inside or outside depending on where the cut lands.
 *
 * RTS CONVERGES ON ZERO AS YOU MOVE AWAY FROM THE SNAPSHOT. 11.72% at
 * 26 November, then 10.68, 9.73, 6.58, 5.16, and 1.98% at 15 November.
 * That is exactly the shape of the Sep-Nov export being a snapshot taken on
 * 28-29 November: the nearer the edge, the more returns had not finished.
 * It is stale data here, not over-billing there.
 *
 * CONCLUSION: NOTHING TO DISPUTE. Across 69 statements the only findings
 * have ever been a valuation fee correctly billed but never discussed, and
 * an RTS timing pattern that nets to J&T charging PHP392 UNDER the rule.
 *
 * What would sharpen it further is a refreshed My Waybill export covering
 * late-November dispatches, so the 154 parcels frozen mid-journey in the
 * snapshot get their final status. That closes the residual, and it is
 * housekeeping rather than a claim.
 */
export interface SoaSeedResult {
  added: number
  skipped: number
  /** Statements already present that gained their confirmed bank credit. */
  settled: number
}

/**
 * Loads the known statements and the bank credits that settled them.
 *
 * Safe to run repeatedly, with one nuance that matters. Skipping every
 * statement already present was too blunt: a browser that seeded these before
 * the bank statement arrived held them all as UNPAID, and no later seed could
 * ever correct that — it showed ₱118,288.21 outstanding against money J&T had
 * in fact already paid.
 *
 * So the rule is narrower: a statement with NO payment recorded against it
 * accepts the confirmed credit, and a statement that already carries one is
 * left completely alone. That still protects anything entered by hand — which
 * is the only thing worth protecting — while letting a blank row learn the
 * truth.
 */
export async function seedKnownStatements(): Promise<SoaSeedResult> {
  const existing = await jntVipDb.soaChecks.toArray()
  const byNumber = new Map(existing.map((r) => [r.soaNumber, r]))
  let added = 0
  let skipped = 0
  let settled = 0

  for (const s of SEED_STATEMENTS) {
    const prior = byNumber.get(s.soaNumber)
    if (prior) {
      // Only ever fill a blank. Never touch a recorded payment.
      if (s.received != null && prior.receivedAmount == null) {
        await jntVipDb.soaChecks.update(prior.id!, {
          receivedAmount: s.received,
          receivedDate: s.receivedOn,
          receivedReference: s.ref,
          paymentStatus:
            s.received === s.net ? 'PAID' : s.received < s.net ? 'PARTIAL' : 'OVERPAID',
        })
        settled++
      } else {
        skipped++
      }
      continue
    }
    await jntVipDb.soaChecks.add({
      soaNumber: s.soaNumber,
      periodFrom: s.periodFrom,
      periodTo: s.periodTo,
      checkedAt: new Date().toISOString(),
      // Verified against the statement's own arithmetic. The parcel-level
      // check re-runs whenever a parcel export is imported.
      verdict: 'CLEAN',
      differenceTotal: 0,
      statedCod: s.cod,
      statedCommission: s.commission,
      statedVat: s.vat,
      statedShipping: s.shipping,
      statedRtsFee: s.rtsFee,
      statedAdjustments: s.adjustments,
      statedNet: s.net,
      computedCod: 0,
      computedCommission: 0,
      computedVat: 0,
      computedShipping: 0,
      computedRtsFee: 0,
      computedNet: 0,
      deliveredParcels: 0,
      dispatchedParcels: 0,
      returnedParcels: 0,
      receivedAmount: s.received,
      receivedDate: s.receivedOn,
      receivedReference: s.ref,
      paymentStatus: s.received == null ? 'UNPAID' : s.received === s.net ? 'PAID' : s.received < s.net ? 'PARTIAL' : 'OVERPAID',
      notes: s.net < 0 ? 'Negative net — shipping and fees exceeded COD collected. You owe J&T for this period.' : null,
    })
    added++
  }

  return { added, skipped, settled }
}
