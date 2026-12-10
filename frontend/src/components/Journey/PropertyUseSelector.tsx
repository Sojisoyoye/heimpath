/**
 * Property Use Selector Component
 * Allows user to select whether they plan to live in or rent out the property
 */

import { Building2, Home } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"

interface IProps {
  value?: "live_in" | "rent_out"
  onChange: (value: "live_in" | "rent_out") => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Options; label and description are propertyUse.<value>.* in plan.json. */
const PROPERTY_USE_OPTIONS = [
  { value: "live_in" as const, Icon: Home },
  { value: "rent_out" as const, Icon: Building2 },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Single property use option card. */
function PropertyUseOption(props: {
  option: (typeof PROPERTY_USE_OPTIONS)[number]
  isSelected: boolean
  onSelect: () => void
}) {
  const { option, isSelected, onSelect } = props
  const { t } = useTranslation("plan")
  const { Icon } = option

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
          {t(`propertyUse.${option.value}.label`)}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(`propertyUse.${option.value}.description`)}
      </p>
    </button>
  )
}

/** Default component. Property use intent selector. */
function PropertyUseSelector(props: IProps) {
  const { value, onChange, className } = props
  const { t } = useTranslation("plan")

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-lg font-semibold">{t("propertyUse.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("propertyUse.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PROPERTY_USE_OPTIONS.map((option) => (
          <PropertyUseOption
            key={option.value}
            option={option}
            isSelected={value === option.value}
            onSelect={() => onChange(option.value)}
          />
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyUseSelector }
