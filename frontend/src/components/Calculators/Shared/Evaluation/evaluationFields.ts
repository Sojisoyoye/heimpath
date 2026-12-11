/**
 * Read-only field groups of a shared property evaluation.
 */

import type { TFunction } from "i18next"

import { formatEur } from "@/common/utils"
import { formatEur2, formatNumber } from "@/common/utils/formatters"
import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import type { ISharedField } from "../SharedFieldGrid"

/******************************************************************************
                              Types
******************************************************************************/

export interface ISharedFieldGroup {
  title: string
  fields: ISharedField[]
}

/** `t` bound to the calculators namespace. */
export type CalculatorsT = TFunction<"calculators">

/******************************************************************************
                              Functions
******************************************************************************/

/** True when the evaluation has no rent (the owner plans to live in it). */
export function isOwnerOccupied(evaluation: PropertyEvaluationPublic): boolean {
  return (
    evaluation.totalColdRentMonthly === 0 && evaluation.warmRentMonthly === 0
  )
}

/** A value in percent with two decimals: 4.25 -> "4.25%" / "4,25 %". */
export function formatPercent2(t: CalculatorsT, percent: number): string {
  return t("sharedEvaluation.percent", { value: formatNumber(percent, 2) })
}

/** Field groups of a shared evaluation, all property-level and before tax. */
export function buildEvaluationGroups(
  t: CalculatorsT,
  evaluation: PropertyEvaluationPublic,
): ISharedFieldGroup[] {
  const ownerOccupied = isOwnerOccupied(evaluation)
  const cashflowLabel = ownerOccupied
    ? t("sharedEvaluation.fields.monthlyResult")
    : t("sharedEvaluation.fields.monthlyCashflow")

  const groups: ISharedFieldGroup[] = [
    {
      title: t("sharedEvaluation.groups.purchase"),
      fields: [
        {
          label: t("sharedEvaluation.fields.size"),
          value: t("sharedEvaluation.squareMeters", {
            value: formatNumber(evaluation.squareMeters),
          }),
        },
        {
          label: t("sharedEvaluation.fields.purchasePrice"),
          value: formatEur(evaluation.purchasePrice),
        },
        {
          label: t("sharedEvaluation.fields.pricePerM2"),
          value: formatEur(evaluation.pricePerM2),
        },
        {
          label: t("sharedEvaluation.fields.closingCosts"),
          value: formatEur(evaluation.totalClosingCosts),
        },
        {
          label: t("sharedEvaluation.fields.totalInvestment"),
          value: formatEur(evaluation.totalInvestment),
        },
      ],
    },
    {
      title: ownerOccupied
        ? t("sharedEvaluation.groups.runningCosts")
        : t("sharedEvaluation.groups.rentAndRunningCosts"),
      fields: [
        ...(ownerOccupied
          ? []
          : [
              {
                label: t("sharedEvaluation.fields.coldRent"),
                value: formatEur2(evaluation.totalColdRentMonthly),
              },
              {
                label: t("sharedEvaluation.fields.warmRent"),
                value: formatEur2(evaluation.warmRentMonthly),
              },
            ]),
        {
          label: t("sharedEvaluation.fields.hausgeld"),
          value: formatEur2(evaluation.totalHausgeldMonthly),
        },
        {
          label: t("sharedEvaluation.fields.nonAllocable"),
          value: formatEur2(evaluation.nonAllocableCostsMonthly),
        },
      ],
    },
    {
      title: t("sharedEvaluation.groups.financing"),
      fields: [
        {
          label: t("sharedEvaluation.fields.loan"),
          value: formatPercent2(t, evaluation.loanPercent),
        },
        {
          label: t("sharedEvaluation.fields.interestRate"),
          value: formatPercent2(t, evaluation.interestRatePercent),
        },
        {
          label: t("sharedEvaluation.fields.loanPayment"),
          value: formatEur2(evaluation.monthlyDebtService),
        },
      ],
    },
    {
      title: t("sharedEvaluation.groups.returns"),
      fields: [
        ...(ownerOccupied
          ? []
          : [
              {
                label: t("sharedEvaluation.fields.grossYield"),
                value: formatPercent2(t, evaluation.grossRentalYield * 100),
              },
              {
                label: t("sharedEvaluation.fields.priceToRent"),
                value: t("sharedEvaluation.factor", {
                  value: formatNumber(evaluation.factorColdRentVsPrice, 1),
                }),
              },
            ]),
        {
          label: cashflowLabel,
          value: formatEur2(evaluation.monthlyCashflowPretax),
        },
      ],
    },
  ]
  return groups
}
