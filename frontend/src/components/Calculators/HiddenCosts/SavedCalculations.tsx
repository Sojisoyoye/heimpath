/**
 * Saved Calculations
 * The user's saved hidden cost calculations, each with opt-in sharing.
 */

import { useTranslation } from "react-i18next"

import { GERMAN_STATES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
import type { HiddenCostCalculationSummary } from "@/models/calculator"
import { CalculatorSection } from "../common/CalculatorLayout"
import { DeleteSavedButton } from "../common/DeleteSavedButton"
import { ShareLinkControl } from "../common/ShareLink"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  calculations: HiddenCostCalculationSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved calculations list. */
function SavedCalculations(props: Readonly<IProps>) {
  const { calculations, onDelete, isDeleting } = props
  const { t } = useTranslation("calculators")

  return (
    <CalculatorSection title={t("hiddenCosts.saved.title")}>
      <ul className="border-t">
        {calculations.map((calc) => {
          const stateName =
            GERMAN_STATES.find((s) => s.code === calc.stateCode)?.name ||
            calc.stateCode
          const label =
            calc.name ||
            t("hiddenCosts.saved.fallbackName", {
              state: stateName,
              price: formatEur(calc.propertyPrice),
            })
          return (
            <li key={calc.id} className="space-y-3 border-b py-4">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{label}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("hiddenCosts.saved.total", {
                      amount: formatEur(calc.totalCostOfOwnership),
                    })}
                    {" · "}
                    {formatDate(calc.createdAt, { dateStyle: "medium" })}
                  </p>
                </div>
                <DeleteSavedButton
                  itemLabel={label}
                  onDelete={() => onDelete(calc.id)}
                  disabled={isDeleting}
                />
              </div>
              <ShareLinkControl
                kind="hidden-costs"
                recordId={calc.id}
                shareId={calc.shareId}
              />
            </li>
          )
        })}
      </ul>
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedCalculations }
