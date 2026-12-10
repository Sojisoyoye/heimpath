/**
 * Mortgage Amortisation Table
 * Year-by-year amortisation schedule
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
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

/** Money columns after "Year", in order; headers are in calculators.json. */
const NUMBER_COLUMNS = [
  "payment",
  "interest",
  "repayment",
  "special",
  "balance",
] as const

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationTable(props: Readonly<IProps>) {
  const { result, fixedRatePeriod } = props
  const [showAll, setShowAll] = useState(false)
  const { t } = useTranslation("calculators")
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
          <caption className="sr-only">{t("mortgage.table.caption")}</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="w-px whitespace-nowrap py-2 text-left font-medium">
                {t("mortgage.table.year")}
              </th>
              {NUMBER_COLUMNS.map((column) => (
                <th key={column} className="py-2 text-right font-medium">
                  {t(`mortgage.table.${column}`)}
                </th>
              ))}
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
                    {t("mortgage.table.yearRow", { year: row.year })}
                    {isFixedEnd && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        {t("mortgage.table.fixedEnds")}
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
            ? t("mortgage.table.showFewer")
            : t("mortgage.table.showAll", { total: result.schedule.length })}
        </Button>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisationTable }
