/**
 * Mortgage Amortisation Table
 * Year-by-year amortisation schedule
 */

import { useState } from "react"
import { cn } from "@/common/utils"
import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { Button } from "@/components/ui/button"
import type { MortgageResult } from "@/models/mortgageAmortisation"

interface IProps {
  result: MortgageResult
  fixedRatePeriod: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

/** Years shown before "Show all years". */
const COLLAPSED_YEARS = 10

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationTable(props: Readonly<IProps>) {
  const { result, fixedRatePeriod } = props
  const [showAll, setShowAll] = useState(false)
  // The years up to the end of the fixed rate matter most; the rest on request
  const visibleCount = Math.max(fixedRatePeriod, COLLAPSED_YEARS)
  const rows = showAll
    ? result.schedule
    : result.schedule.slice(0, visibleCount)
  const hidden = result.schedule.length - rows.length

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">Repayment schedule by year</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="w-px whitespace-nowrap py-2 text-left font-medium">
                Year
              </th>
              <th className="py-2 text-right font-medium">Payment</th>
              <th className="py-2 text-right font-medium">Interest</th>
              <th className="py-2 text-right font-medium">Repayment</th>
              <th className="py-2 text-right font-medium">Special</th>
              <th className="py-2 text-right font-medium">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isFixedEnd = row.year === fixedRatePeriod
              return (
                <tr
                  key={row.year}
                  className={cn("border-b", isFixedEnd && "font-medium")}
                >
                  <td className="w-px whitespace-nowrap py-2 pr-4">
                    Year {row.year}
                    {isFixedEnd && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        (fixed rate ends)
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(row.annualPayment)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(row.interestPortion)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(row.principalPortion)}
                  </td>
                  <td className="py-2 text-right">
                    {row.specialRepayment > 0
                      ? CURRENCY.format(row.specialRepayment)
                      : "—"}
                  </td>
                  <td className="py-2 text-right font-medium">
                    {CURRENCY.format(row.remainingBalance)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {(hidden > 0 || showAll) && result.schedule.length > visibleCount && (
        <Button
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
        >
          {showAll
            ? "Show fewer years"
            : `Show all ${result.schedule.length} years`}
        </Button>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisationTable }
