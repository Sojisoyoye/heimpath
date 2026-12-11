/**
 * Verdict sentence for the evaluation result (in-app UX redesign §4.6).
 *
 * Pure functions only: no React, no `@/` imports, so the Playwright unit spec
 * (tests/evaluation-verdict.spec.ts) can import this file directly. Text
 * comes from the evaluate namespace through the caller's `t` (English
 * without one).
 */

import {
  formatMoney,
  PERCENT_FORMATTER,
  wholeEuros as roundWholeEuros,
} from "../../../../common/utils/formatters"
import { type EvaluateT, englishT } from "./translate"

/******************************************************************************
                              Types
******************************************************************************/

export type EvaluationPurpose = "rent_out" | "live_in"

/** "loss" is shown in muted red; the others in ink. */
export type VerdictTone = "loss" | "gain" | "neutral"

export interface IVerdictInput {
  purpose: EvaluationPurpose
  /** Monthly cashflow after tax (rent minus all costs, loan and tax effect). */
  monthlyAfterTax: number
  /** Monthly cashflow before tax. */
  monthlyBeforeTax: number
  /** Hausgeld plus loan interest and repayment (owner-occupiers). */
  monthlyOwnerCost: number
  /** Loan repayment per month (builds equity). */
  monthlyRepayment: number
}

export interface IVerdict {
  /** Text before the amount, e.g. "This apartment costs you ". */
  lead: string
  /** The amount without a sign, e.g. "€89"; empty when there is none. */
  amount: string
  /** Text after the amount, e.g. " a month." */
  tail: string
  tone: VerdictTone
  /** The whole sentence, for aria labels, titles and tests. */
  sentence: string
  /** One explanatory sentence under the verdict. */
  support: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Whole euros as a positive amount: "€89". */
function wholeEuros(value: number): string {
  return formatMoney(Math.abs(value))
}

/**
 * The yearly amount in whole euros, "€1,070". Twelve times the monthly figure
 * rounded once, the same way the red flag text rounds it.
 */
function yearly(monthly: number): string {
  return formatMoney(roundWholeEuros(Math.abs(monthly) * 12))
}

function build(
  lead: string,
  amount: string,
  tail: string,
  tone: VerdictTone,
  support: string,
): IVerdict {
  return {
    lead,
    amount,
    tail,
    tone,
    sentence: `${lead}${amount}${tail}`,
    support,
  }
}

/** Owner-occupier: what owning costs each month, before any tax effect. */
function ownerVerdict(input: IVerdictInput, t: EvaluateT): IVerdict {
  const cost = Math.max(0, input.monthlyOwnerCost)
  const repayment = Math.max(0, input.monthlyRepayment)
  const support =
    roundWholeEuros(repayment) > 0
      ? t("verdict.ownerSupportRepayment", { amount: wholeEuros(repayment) })
      : t("verdict.ownerSupport")
  return build(
    t("verdict.ownerLead"),
    wholeEuros(cost),
    t("verdict.tail"),
    "neutral",
    support,
  )
}

/**
 * Build the verdict: a sentence that restates the user's own after-tax
 * monthly number. Amounts that round to €0 read as "pays for itself".
 */
export function buildVerdict(
  input: IVerdictInput,
  t: EvaluateT = englishT,
): IVerdict {
  if (input.purpose === "live_in") return ownerVerdict(input, t)

  const after = roundWholeEuros(input.monthlyAfterTax)
  const before = roundWholeEuros(input.monthlyBeforeTax)

  if (after === 0) {
    return build(
      t("verdict.breakEven"),
      "",
      "",
      "neutral",
      t("verdict.breakEvenSupport"),
    )
  }

  const yearlyAmount = yearly(input.monthlyAfterTax)
  if (after < 0) {
    const support =
      before > 0
        ? t("verdict.lossSupportTax", { yearly: yearlyAmount })
        : t("verdict.lossSupport", { yearly: yearlyAmount })
    return build(
      t("verdict.lossLead"),
      wholeEuros(after),
      t("verdict.tail"),
      "loss",
      support,
    )
  }

  const support =
    before < 0
      ? t("verdict.gainSupportTax", {
          amount: wholeEuros(before),
          yearly: yearlyAmount,
        })
      : t("verdict.gainSupport", { yearly: yearlyAmount })
  return build(
    t("verdict.gainLead"),
    wholeEuros(after),
    t("verdict.tail"),
    "gain",
    support,
  )
}

/** Short result for the mobile bar: "−€89/mo" or "+€2/mo". */
export function formatMonthlyShort(
  value: number,
  t: EvaluateT = englishT,
): string {
  return t("verdict.monthlyShort", {
    amount: formatMoney(value, { signed: true }),
  })
}

/** Percent with one decimal in the active language: "3.7%", "3,7 %". */
export function formatPercent(fraction: number): string {
  return PERCENT_FORMATTER.format(fraction)
}

/**
 * Net yield (Nettorendite) as a fraction: yearly rent minus the costs a tenant
 * doesn't pay, over the total investment (purchase price plus buying costs).
 */
export function netYield(results: {
  totalInvestment: number
  monthlyCashflowPretax: number
  monthlyDebtService: number
}): number {
  const yearlyNoi =
    (results.monthlyCashflowPretax + results.monthlyDebtService) * 12
  return results.totalInvestment > 0 ? yearlyNoi / results.totalInvestment : 0
}

/** "20% deposit + buying costs" for the cash-needed number. */
export function cashNeededNote(
  loanPercent: number,
  includeAcquisitionCosts: boolean,
  t: EvaluateT = englishT,
): string {
  const deposit = Math.max(0, Math.round(100 - loanPercent))
  if (includeAcquisitionCosts) {
    return deposit > 0
      ? t("verdict.cashDepositWithCosts", { deposit })
      : t("verdict.cashLoanCoversAll")
  }
  return deposit > 0
    ? t("verdict.cashDeposit", { deposit })
    : t("verdict.cashCostsOnly")
}
