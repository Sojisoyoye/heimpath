/**
 * Key Numbers
 * Four numbers in a hairline row (2×2 on mobile): no cards, tabular figures,
 * no cents. Free for everyone (task #312).
 */

import { useTranslation } from "react-i18next"

import { cn, formatMoney, wholeEuros } from "@/common/utils"
import {
  formatNumber,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import type { EvaluationResults, PropertyEvaluationState } from "../types"
import type { ILedger } from "./ledger"
import type { EvaluateT } from "./translate"
import { cashNeededNote, netYield } from "./verdict"

interface IProps {
  results: EvaluationResults
  inputs: PropertyEvaluationState
  isOwnerOccupier: boolean
  /** The monthly figures, the same ones the breakdown shows. */
  ledger: ILedger
}

interface IKeyNumber {
  label: string
  value: string
  note: string
  isLoss?: boolean
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "Cash you need", the first number for investors and owners alike. */
function cashNeeded(
  results: EvaluationResults,
  inputs: PropertyEvaluationState,
  t: EvaluateT,
): IKeyNumber {
  return {
    label: t("result.keyNumbers.cashNeeded"),
    value: formatMoney(Math.max(0, results.equity)),
    note: cashNeededNote(
      inputs.financing.loanPercent,
      inputs.financing.includeAcquisitionCosts,
      t,
    ),
  }
}

function investorNumbers(
  results: EvaluationResults,
  inputs: PropertyEvaluationState,
  ledger: ILedger,
  t: EvaluateT,
): IKeyNumber[] {
  const after = ledger.total
  return [
    cashNeeded(results, inputs, t),
    {
      label: t("result.keyNumbers.perMonthAfterTax"),
      value: formatMoney(after, { signed: true }),
      note: t("result.keyNumbers.beforeTax", {
        amount: formatMoney(ledger.beforeTax, { signed: true }),
      }),
      isLoss: wholeEuros(after) < 0,
    },
    {
      label: t("result.keyNumbers.grossYield"),
      value: PERCENT_FORMATTER.format(results.grossRentalYield),
      note: t("result.keyNumbers.netYield", {
        percent: PERCENT_FORMATTER.format(netYield(results)),
      }),
    },
    {
      label: t("result.keyNumbers.priceVsRent"),
      value: t("result.keyNumbers.factor", {
        factor: formatNumber(results.factorColdRentVsPrice, 1),
      }),
      note: t("result.keyNumbers.coldRentYear", {
        amount: formatMoney(results.netColdRentAnnual),
      }),
    },
  ]
}

function ownerNumbers(
  results: EvaluationResults,
  inputs: PropertyEvaluationState,
  ledger: ILedger,
  t: EvaluateT,
): IKeyNumber[] {
  return [
    cashNeeded(results, inputs, t),
    {
      label: t("result.keyNumbers.perMonth"),
      value: formatMoney(ledger.ownerCost),
      note: t("result.keyNumbers.ofItRepayment", {
        amount: formatMoney(ledger.repayment),
      }),
    },
    {
      label: t("result.keyNumbers.loan"),
      value: formatMoney(results.loanAmount),
      note: t("result.keyNumbers.interest", {
        rate: formatRate(inputs.financing.interestRatePercent),
      }),
    },
    {
      label: t("result.keyNumbers.pricePerSqm"),
      value: formatMoney(results.pricePerM2),
      note: t("result.squareMeters", {
        value: formatNumber(inputs.propertyInfo.squareMeters),
      }),
    },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The four numbers under the verdict. */
function KeyNumbers(props: IProps) {
  const { results, inputs, isOwnerOccupier, ledger } = props
  const { t } = useTranslation("evaluate")
  const numbers = isOwnerOccupier
    ? ownerNumbers(results, inputs, ledger, t)
    : investorNumbers(results, inputs, ledger, t)

  return (
    <dl
      className="mt-7 grid grid-cols-2 border-y sm:mt-10 sm:grid-cols-4"
      data-testid="evaluation-key-numbers"
    >
      {numbers.map((n, i) => (
        <div
          key={n.label}
          className={cn(
            "py-3.5 pr-3 sm:py-[18px] sm:pr-4",
            i % 2 === 1 && "border-l pl-3.5",
            i >= 2 && "border-t sm:border-t-0",
            i === 2 && "sm:border-l sm:pl-4",
            i % 2 === 1 && "sm:pl-4",
          )}
        >
          <dt className="text-[13px] text-ink-3">{n.label}</dt>
          <dd
            className={cn(
              "tabular-nums mt-1 text-[22px] font-medium tracking-[-0.01em] sm:text-2xl",
              n.isLoss && "text-destructive",
            )}
          >
            {n.value}
          </dd>
          <dd className="text-[13px] text-ink-3">{n.note}</dd>
        </div>
      ))}
    </dl>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { KeyNumbers }
