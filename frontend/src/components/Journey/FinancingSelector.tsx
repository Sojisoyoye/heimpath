/**
 * Financing Selector Component
 * Allows user to select financing type for their property purchase
 */

import { Link } from "@tanstack/react-router"
import { Banknote, Building2, Info, Percent } from "lucide-react"
import { useTranslation } from "react-i18next"
import { FINANCING_TYPES } from "@/common/constants"
import { FEATURES } from "@/common/constants/features"
import { cn } from "@/common/utils"
import type { FinancingType } from "@/models/journey"

interface IProps {
  value?: FinancingType
  onChange: (value: FinancingType) => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const FINANCING_ICONS: Record<FinancingType, typeof Banknote> = {
  cash: Banknote,
  mortgage: Building2,
  mixed: Percent,
}

/******************************************************************************
                              Components
******************************************************************************/

/** Single financing option. */
function FinancingOption(
  props: Readonly<{
    type: (typeof FINANCING_TYPES)[number]
    isSelected: boolean
    onSelect: () => void
  }>,
) {
  const { type, isSelected, onSelect } = props
  const { t } = useTranslation("plan")
  const Icon = FINANCING_ICONS[type.value]

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border-2 p-6 transition-all hover:border-foreground/30 text-left",
        isSelected ? "border-primary" : "border-muted",
      )}
    >
      <div className="flex items-center gap-3">
        <Icon className={cn("h-5 w-5", "text-primary")} />
        <span className={cn("text-lg font-medium", "text-foreground")}>
          {t(`financingTypes.${type.value}`)}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(`financingSelector.descriptions.${type.value}`)}
      </p>
    </button>
  )
}

/** Default component. Financing type selector. */
function FinancingSelector(props: Readonly<IProps>) {
  const { value, onChange, className } = props
  const { t } = useTranslation("plan")

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-lg font-semibold">
          {t("financingSelector.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t("financingSelector.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {FINANCING_TYPES.map((type) => (
          <FinancingOption
            key={type.value}
            type={type}
            isSelected={value === type.value}
            onSelect={() => onChange(type.value as FinancingType)}
          />
        ))}
      </div>

      {value === "mortgage" && (
        <div className="flex items-start gap-2">
          <Info className="h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-medium">
              {t("financingSelector.mortgageTitle")}
            </p>
            <p className="text-muted-foreground">
              {t("financingSelector.mortgageBody")}
              {FEATURES.mortgageGuide && (
                <>
                  {" "}
                  <Link
                    to="/mortgage-guide"
                    className="font-medium underline underline-offset-2"
                  >
                    {t("financingSelector.guideLink")}
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FinancingSelector }
