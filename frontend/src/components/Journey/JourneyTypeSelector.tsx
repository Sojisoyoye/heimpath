/**
 * Journey Type Selector Component
 * Allows user to select between buying a property or renting an apartment
 */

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

const JOURNEY_TYPE_OPTIONS = [
  {
    value: "buying" as const,
    label: "Buy a property",
    description:
      "Seven steps from your total cost to the keys, with one thing to do at a time.",
  },
  {
    value: "rental" as const,
    label: "Rent an apartment",
    description:
      "From the search and your application to the lease and moving in.",
  },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Single journey type option card. */
function JourneyTypeOption(props: {
  option: (typeof JOURNEY_TYPE_OPTIONS)[number]
  isSelected: boolean
  onSelect: () => void
}) {
  const { option, isSelected, onSelect } = props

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
      <span className="text-[15px] font-medium">{option.label}</span>
      <span className="text-sm text-muted-foreground">
        {option.description}
      </span>
    </button>
  )
}

/** Default component. Journey type selector (buy vs rent). */
function JourneyTypeSelector(props: IProps) {
  const { value, onChange, className } = props

  return (
    <div className={cn("space-y-4", className)}>
      <h2 className="font-medium">What would you like to do?</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        {JOURNEY_TYPE_OPTIONS.map((option) => (
          <JourneyTypeOption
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

export { JourneyTypeSelector }
