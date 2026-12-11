/**
 * Deductible Expenses Section
 * Shows which expenses are deductible and non-resident availability
 */

import { CheckCircle2, Receipt, XCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DEDUCTIBLE_EXPENSES } from "../countryTaxData"

/******************************************************************************
                              Components
******************************************************************************/

function ExpensesSection() {
  const { t } = useTranslation("taxGuide")

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-semibold text-sm">{t("expenses.title")}</h4>
      </div>
      <div className="space-y-1.5">
        {DEDUCTIBLE_EXPENSES.map((e) => (
          <div key={e.key} className="flex items-start gap-2 text-sm">
            {e.availableToNonResidents ? (
              <CheckCircle2 className="h-4 w-4 text-foreground shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-medium">
                {t(`expenses.items.${e.key}.category`)}
              </span>
              <span className="text-muted-foreground">
                {" — "}
                {t(`expenses.items.${e.key}.description`)}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        <CheckCircle2 className="inline h-3 w-3 text-foreground mr-1" />
        {t("expenses.available")}
        <XCircle className="inline h-3 w-3 text-muted-foreground ml-3 mr-1" />
        {t("expenses.residentsOnly")}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ExpensesSection }
