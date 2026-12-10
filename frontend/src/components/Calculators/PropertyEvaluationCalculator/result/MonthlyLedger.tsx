/**
 * Monthly Ledger
 * "How the €89 adds up": the monthly breakdown as a hairline ledger. Cents are
 * allowed here (and only here); a real minus sign throughout. The rows come
 * from buildLedger (ledger.ts) and add up exactly as shown.
 */

import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import type { ILedger } from "./ledger"

interface IProps {
  ledger: ILedger
  /** "How the €89 adds up" */
  title: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The monthly breakdown. */
function MonthlyLedger(props: IProps) {
  const { ledger, title } = props
  const { t } = useTranslation("evaluate")

  return (
    <section className="mt-12 sm:mt-14" data-testid="evaluation-breakdown">
      <h2 className="text-xl font-semibold tracking-[-0.01em]">{title}</h2>
      <table
        className="tabular-nums mt-4 w-full border-collapse"
        aria-label={t("breakdown.ariaLabel")}
      >
        <tbody>
          {ledger.rows.map((row) => {
            const isSum = row.kind === "sum"
            const isTotal = row.kind === "total"
            const isLoss = (isSum || isTotal) && row.amount < 0
            return (
              <tr
                key={row.label}
                className={cn(
                  !isTotal && "border-b",
                  isSum && "border-t border-t-foreground font-semibold",
                  isTotal && "text-[17px] font-semibold",
                )}
              >
                <td className={cn("py-2.5 pr-3", isTotal && "pt-3.5")}>
                  {row.label}
                  {row.hint && (
                    <span className="ml-1 text-[13px] font-normal text-ink-3">
                      {row.hint}
                    </span>
                  )}
                </td>
                <td
                  className={cn(
                    "whitespace-nowrap py-2.5 text-right",
                    isTotal && "pt-3.5",
                    isLoss && "text-destructive",
                  )}
                >
                  {formatMoney(row.amount, { cents: true, signed: row.signed })}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MonthlyLedger }
