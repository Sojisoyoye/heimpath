/**
 * Journey Summary Component
 * Review summary for journey wizard before submission
 */

import { Sparkles } from "lucide-react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { formatDate, formatEur } from "@/common/utils"
import type {
  FinancingType,
  JourneyType,
  PropertyType,
  ResidencyStatus,
} from "@/models/journey"

/******************************************************************************
                              Types
******************************************************************************/

export interface WizardState {
  journeyType?: JourneyType
  propertyType?: PropertyType
  propertyUse?: "live_in" | "rent_out"
  targetState?: string
  financingType?: FinancingType
  budgetMin?: number
  budgetMax?: number
  targetDate?: string
  residencyStatus?: ResidencyStatus
}

interface IProps {
  state: WizardState
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Summary review before submission. */
function JourneySummary(props: Readonly<IProps>) {
  const { state } = props
  const { t } = useTranslation("plan")

  const isRental = state.journeyType === "rental"

  const stateName =
    GERMAN_STATES.find((s) => s.code === state.targetState)?.name ||
    state.targetState

  const formatMonthYear = (dateStr?: string) =>
    formatDate(
      dateStr,
      { month: "long", year: "numeric" },
      t("summary.notSpecified"),
    )

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">{t("summary.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {isRental ? t("summary.subtitleRental") : t("summary.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            {t("summary.journeyType")}
          </p>
          <p className="font-medium">
            {isRental ? t("summary.rent") : t("summary.buy")}
          </p>
        </div>
        {!isRental && (
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">
              {t("summary.propertyType")}
            </p>
            <p className="font-medium capitalize">
              {state.propertyType &&
                t(`summary.propertyTypes.${state.propertyType}`)}
            </p>
          </div>
        )}
        {!isRental && (
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">
              {t("summary.purpose")}
            </p>
            <p className="font-medium">
              {state.propertyUse
                ? t(`summary.propertyUse.${state.propertyUse}`)
                : t("summary.notSpecified")}
            </p>
          </div>
        )}
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            {t("summary.location")}
          </p>
          <p className="font-medium">{stateName}</p>
        </div>
        {!isRental && (
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">
              {t("summary.financing")}
            </p>
            <p className="font-medium capitalize">
              {state.financingType &&
                t(`summary.financingTypes.${state.financingType}`)}
            </p>
          </div>
        )}
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            {isRental ? t("summary.monthlyBudget") : t("summary.budgetRange")}
          </p>
          <p className="font-medium">
            {state.budgetMin != null && state.budgetMax != null
              ? t("summary.range", {
                  min: formatEur(state.budgetMin),
                  max: formatEur(state.budgetMax),
                })
              : formatEur(
                  state.budgetMax ?? state.budgetMin,
                  t("summary.notSpecified"),
                )}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            {isRental ? t("summary.moveInDate") : t("summary.purchaseDate")}
          </p>
          <p className="font-medium">{formatMonthYear(state.targetDate)}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            {t("summary.residency")}
          </p>
          <p className="font-medium">
            {state.residencyStatus
              ? t(`summary.residencyStatus.${state.residencyStatus}`)
              : t("summary.notSpecified")}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2">
        <Sparkles className="h-5 w-5 shrink-0 text-primary" />
        <div className="text-sm">
          <p className="font-medium">{t("summary.readyTitle")}</p>
          <p className="text-muted-foreground">{t("summary.readyBody")}</p>
        </div>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneySummary }
