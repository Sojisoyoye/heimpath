/**
 * Key Numbers
 * Four numbers in a hairline row (2×2 on mobile): no cards, tabular figures,
 * no cents. Free for everyone (task #312).
 */

import { cn, formatMoney, wholeEuros } from "@/common/utils"
import type { EvaluationResults, PropertyEvaluationState } from "../types"
import type { ILedger } from "./ledger"
import { cashNeededNote, formatPercent, netYield } from "./verdict"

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

function investorNumbers(
  results: EvaluationResults,
  inputs: PropertyEvaluationState,
  ledger: ILedger,
): IKeyNumber[] {
  const after = ledger.total
  return [
    {
      label: "Cash you need",
      value: formatMoney(Math.max(0, results.equity)),
      note: cashNeededNote(
        inputs.financing.loanPercent,
        inputs.financing.includeAcquisitionCosts,
      ),
    },
    {
      label: "Per month, after tax",
      value: formatMoney(after, { signed: true }),
      note: `${formatMoney(ledger.beforeTax, { signed: true })} before tax`,
      isLoss: wholeEuros(after) < 0,
    },
    {
      label: "Gross yield",
      value: formatPercent(results.grossRentalYield),
      note: `Net ${formatPercent(netYield(results))} incl. buying costs`,
    },
    {
      label: "Price vs. yearly rent",
      value: `${results.factorColdRentVsPrice.toFixed(1)}×`,
      note: `Cold rent ${formatMoney(results.netColdRentAnnual)}/yr`,
    },
  ]
}

function ownerNumbers(
  results: EvaluationResults,
  inputs: PropertyEvaluationState,
  ledger: ILedger,
): IKeyNumber[] {
  return [
    {
      label: "Cash you need",
      value: formatMoney(Math.max(0, results.equity)),
      note: cashNeededNote(
        inputs.financing.loanPercent,
        inputs.financing.includeAcquisitionCosts,
      ),
    },
    {
      label: "Per month",
      value: formatMoney(ledger.ownerCost),
      note: `${formatMoney(ledger.repayment)} of it repayment`,
    },
    {
      label: "Loan",
      value: formatMoney(results.loanAmount),
      note: `${inputs.financing.interestRatePercent}% interest`,
    },
    {
      label: "Price per m²",
      value: formatMoney(results.pricePerM2),
      note: `${inputs.propertyInfo.squareMeters} m²`,
    },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The four numbers under the verdict. */
function KeyNumbers(props: IProps) {
  const { results, inputs, isOwnerOccupier, ledger } = props
  const numbers = isOwnerOccupier
    ? ownerNumbers(results, inputs, ledger)
    : investorNumbers(results, inputs, ledger)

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
