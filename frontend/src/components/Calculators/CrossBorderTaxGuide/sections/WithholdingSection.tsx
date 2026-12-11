/**
 * Withholding Rates Section
 * Grid of German withholding/tax rates for non-residents
 */

import type { TFunction } from "i18next"
import { Receipt } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatRate } from "@/common/utils/formatters"
import type { ITaxRate, IWithholdingRates } from "../types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  withholding: IWithholdingRates
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "26.375%" / "26,375 %", or "Progressive" when there is no single rate. */
function rateLabel(t: TFunction<"taxGuide">, rate: ITaxRate): string {
  return rate.rate === null
    ? t("withholding.progressive")
    : formatRate(rate.rate * 100)
}

/******************************************************************************
                              Components
******************************************************************************/

function WithholdingSection(props: Readonly<IProps>) {
  const { withholding } = props
  const { t } = useTranslation("taxGuide")
  const rates = [
    { key: "rentalIncome", rate: withholding.rentalIncome },
    { key: "capitalGains", rate: withholding.capitalGains },
    { key: "dividends", rate: withholding.dividends },
  ] as const
  const reduced = withholding.dbaReducedDividends

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-semibold text-sm">{t("withholding.title")}</h4>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {rates.map((r) => (
          <div
            key={r.key}
            className="rounded-lg border p-3 text-center space-y-1"
          >
            <p className="text-xs text-muted-foreground">
              {t(`withholding.${r.key}`)}
            </p>
            <p className="text-lg font-bold">{rateLabel(t, r.rate)}</p>
            {r.rate.note && (
              <p className="text-xs text-muted-foreground">
                {t(`withholding.notes.${r.rate.note}`)}
              </p>
            )}
          </div>
        ))}
      </div>
      {reduced && (
        <p className="text-xs text-muted-foreground">
          {t("withholding.dbaReduced", { rate: rateLabel(t, reduced) })}
          {reduced.note &&
            t("withholding.noteInParens", {
              note: t(`withholding.notes.${reduced.note}`),
            })}
        </p>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { WithholdingSection }
