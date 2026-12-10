/**
 * Journey Type Selector Component
 * Allows user to select between buying a property or renting an apartment
 */

import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import type { JourneyType } from "@/models/journey"

interface IProps {
  value?: JourneyType
  onChange: (value: JourneyType) => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Option values; label and description are journeyType.<value>.* in plan.json. */
const JOURNEY_TYPE_OPTIONS: JourneyType[] = ["buying", "rental"]

/******************************************************************************
                              Components
******************************************************************************/

/** Single journey type option card. */
function JourneyTypeOption(props: {
  option: JourneyType
  isSelected: boolean
  onSelect: () => void
}) {
  const { option, isSelected, onSelect } = props
  const { t } = useTranslation("plan")

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "flex flex-col items-start gap-1 rounded-md border px-4 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        isSelected
          ? "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]"
          : "border-border hover:bg-muted",
      )}
    >
      <span className="text-[15px] font-medium">
        {t(`journeyType.${option}.label`)}
      </span>
      <span className="text-sm text-muted-foreground">
        {t(`journeyType.${option}.description`)}
      </span>
    </button>
  )
}

/** Default component. Journey type selector (buy vs rent). */
function JourneyTypeSelector(props: IProps) {
  const { value, onChange, className } = props
  const { t } = useTranslation("plan")

  return (
    <div className={cn("space-y-4", className)}>
      <h2 className="font-medium">{t("journeyType.title")}</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        {JOURNEY_TYPE_OPTIONS.map((option) => (
          <JourneyTypeOption
            key={option}
            option={option}
            isSelected={value === option}
            onSelect={() => onChange(option)}
          />
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyTypeSelector }
