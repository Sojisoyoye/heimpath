/**
 * Verdict sentence for the evaluation result (in-app UX redesign §4.6).
 *
 * Pure functions only: no React, no `@/` imports, so the Playwright unit spec
 * (tests/evaluation-verdict.spec.ts) can import this file directly.
 */

import {
  formatMoney,
  wholeEuros as roundWholeEuros,
} from "../../../../common/utils/formatters"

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
  /** Text before the amount, e.g. "This flat costs you ". */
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
function ownerVerdict(input: IVerdictInput): IVerdict {
  const cost = Math.max(0, input.monthlyOwnerCost)
  const repayment = Math.max(0, input.monthlyRepayment)
  const support =
    roundWholeEuros(repayment) > 0
      ? `That's the Hausgeld plus the loan interest and repayment. ${wholeEuros(repayment)} of it is repayment, which goes into your equity.`
      : "That's the Hausgeld plus the loan interest and repayment."
  return build(
    "Owning this flat costs ",
    wholeEuros(cost),
    " a month.",
    "neutral",
    support,
  )
}

/**
 * Build the verdict: a sentence that restates the user's own after-tax
 * monthly number. Amounts that round to €0 read as "pays for itself".
 */
export function buildVerdict(input: IVerdictInput): IVerdict {
  if (input.purpose === "live_in") return ownerVerdict(input)

  const after = roundWholeEuros(input.monthlyAfterTax)
  const before = roundWholeEuros(input.monthlyBeforeTax)

  if (after === 0) {
    return build(
      "This flat roughly pays for itself.",
      "",
      "",
      "neutral",
      "After tax, the rent just covers the loan and the running costs.",
    )
  }

  if (after < 0) {
    const support =
      before > 0
        ? `Before tax the rent covers the loan and the running costs, but the tax on the rental profit leaves you short. You'd top up about ${yearly(input.monthlyAfterTax)} a year from your own pocket.`
        : `After tax, the rent doesn't cover the loan and the running costs. You'd top up about ${yearly(input.monthlyAfterTax)} a year from your own pocket.`
    return build(
      "This flat costs you ",
      wholeEuros(after),
      " a month.",
      "loss",
      support,
    )
  }

  const support =
    before < 0
      ? `Before tax you'd top up ${wholeEuros(before)} a month, but the tax you save turns it positive: about ${yearly(input.monthlyAfterTax)} a year left over.`
      : `After tax, the rent covers the loan and the running costs, with about ${yearly(input.monthlyAfterTax)} a year left over.`
  return build(
    "This flat pays you ",
    wholeEuros(after),
    " a month.",
    "gain",
    support,
  )
}

/** Short result for the mobile bar: "−€89/mo" or "+€2/mo". */
export function formatMonthlyShort(value: number): string {
  return `${formatMoney(value, { signed: true })}/mo`
}

/** Percent with one decimal, English style: "3.7%". */
export function formatPercent(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`
}

/**
 * Net yield as a fraction: yearly rent minus the costs a tenant doesn't pay,
 * over the purchase price.
 */
export function netYield(results: {
  grossRentalYield: number
  netColdRentAnnual: number
  monthlyCashflowPretax: number
  monthlyDebtService: number
}): number {
  const price =
    results.grossRentalYield > 0
      ? results.netColdRentAnnual / results.grossRentalYield
      : 0
  const yearlyNoi =
    (results.monthlyCashflowPretax + results.monthlyDebtService) * 12
  return price > 0 ? yearlyNoi / price : 0
}

/** "20% deposit + buying costs" for the cash-needed number. */
export function cashNeededNote(
  loanPercent: number,
  includeAcquisitionCosts: boolean,
): string {
  const deposit = Math.max(0, Math.round(100 - loanPercent))
  if (includeAcquisitionCosts) {
    return deposit > 0
      ? `${deposit}% of price and buying costs`
      : "The loan covers price and buying costs"
  }
  return deposit > 0
    ? `${deposit}% deposit + buying costs`
    : "Buying costs only"
}
