/**
 * Plain-language verdict of a shared property evaluation, built from the
 * public, before-tax figures only. The headline uses the same wording and
 * rounding (half up) as `evaluation_verdict` in
 * backend/app/services/og_image_service.py, so page and share image agree.
 * Only the money format differs: the page follows the site language
 * ("+€85" / "+85 €"), the image keeps the backend's German one ("+85 €").
 * The figures differ on purpose: the page leads with the cashflow, the image
 * leaves it to the headline and shows the price per m² instead.
 */

import { formatEur } from "@/common/utils"
import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import {
  type CalculatorsT,
  formatPercent2,
  isOwnerOccupied,
} from "./evaluationFields"

/******************************************************************************
                              Types
******************************************************************************/

export interface IVerdictFigure {
  label: string
  value: string
}

export interface IEvaluationVerdict {
  headline: string
  /** Sign of the monthly cashflow; shown as text and sign, not colour. */
  isNegative: boolean
  figures: IVerdictFigure[]
}

/******************************************************************************
                              Constants
******************************************************************************/

const MINUS = "−"

/******************************************************************************
                              Functions
******************************************************************************/

/** Whole euros with an explicit sign: "+€85", "−€240", "€0". */
export function formatSignedEur(amount: number): string {
  const rounded = Math.round(amount)
  const sign = rounded > 0 ? "+" : rounded < 0 ? MINUS : ""
  return `${sign}${formatEur(Math.abs(rounded))}`
}

/** Verdict headline and the three figures behind it. */
export function evaluationVerdict(
  t: CalculatorsT,
  evaluation: PropertyEvaluationPublic,
): IEvaluationVerdict {
  const cashflow = Math.round(evaluation.monthlyCashflowPretax)
  const signed = formatSignedEur(cashflow)
  const ownerOccupied = isOwnerOccupied(evaluation)

  let headline = t("sharedEvaluation.verdict.owning", { amount: signed })
  if (!ownerOccupied) {
    headline =
      cashflow >= 0
        ? t("sharedEvaluation.verdict.covers", { amount: signed })
        : t("sharedEvaluation.verdict.doesNotCover", { amount: signed })
  }

  const cashflowFigure = {
    label: ownerOccupied
      ? t("sharedEvaluation.verdict.monthlyResult")
      : t("sharedEvaluation.verdict.monthlyCashflow"),
    value: t("sharedEvaluation.verdict.perMonth", { amount: signed }),
  }
  const priceFigure = {
    label: t("sharedEvaluation.verdict.purchasePrice"),
    value: formatEur(evaluation.purchasePrice),
  }
  const thirdFigure = ownerOccupied
    ? {
        label: t("sharedEvaluation.verdict.pricePerM2"),
        value: formatEur(evaluation.pricePerM2),
      }
    : {
        label: t("sharedEvaluation.verdict.grossYield"),
        value: formatPercent2(t, evaluation.grossRentalYield * 100),
      }

  return {
    headline,
    isNegative: cashflow < 0,
    figures: [cashflowFigure, thirdFigure, priceFigure],
  }
}
