/**
 * Plain-language verdict of a shared property evaluation, built from the
 * public, before-tax figures only. The headline uses the same wording and
 * rounding (half up) as `evaluation_verdict` in
 * backend/app/services/og_image_service.py, so page and share image agree.
 * Only the money format differs: the page uses the app's English format
 * ("+€85"), the image keeps the backend's German one ("+85 €").
 * The figures differ on purpose: the page leads with the cashflow, the image
 * leaves it to the headline and shows the price per m² instead.
 */

import { formatEur } from "@/common/utils"
import { formatPctFromDecimal } from "@/common/utils/formatters"
import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import { isOwnerOccupied } from "./evaluationFields"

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
  evaluation: PropertyEvaluationPublic,
): IEvaluationVerdict {
  const cashflow = Math.round(evaluation.monthlyCashflowPretax)
  const signed = formatSignedEur(cashflow)
  const ownerOccupied = isOwnerOccupied(evaluation)

  let headline = `Owning this flat: ${signed} a month before tax`
  if (!ownerOccupied) {
    headline =
      cashflow >= 0
        ? `Rent covers costs and loan: ${signed} a month before tax`
        : `Rent does not cover costs and loan: ${signed} a month before tax`
  }

  const cashflowFigure = {
    label: ownerOccupied
      ? "Monthly result before tax"
      : "Monthly cashflow before tax",
    value: `${signed} / month`,
  }
  const priceFigure = {
    label: "Purchase price",
    value: formatEur(evaluation.purchasePrice),
  }
  const thirdFigure = ownerOccupied
    ? { label: "Price per m²", value: formatEur(evaluation.pricePerM2) }
    : {
        label: "Gross rental yield",
        value: formatPctFromDecimal(evaluation.grossRentalYield),
      }

  return {
    headline,
    isNegative: cashflow < 0,
    figures: [cashflowFigure, thirdFigure, priceFigure],
  }
}
