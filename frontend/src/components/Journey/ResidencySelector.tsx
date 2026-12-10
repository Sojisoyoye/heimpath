/**
 * Residency Selector Component
 * Allows user to select their residency status
 */

import { Flag, Globe, Home, Info, Plane } from "lucide-react"
import { useTranslation } from "react-i18next"
import { RESIDENCY_STATUS_OPTIONS } from "@/common/constants"
import { cn } from "@/common/utils"
import type { ResidencyStatus } from "@/models/journey"

interface IProps {
  value?: ResidencyStatus
  onChange: (value: ResidencyStatus) => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const RESIDENCY_ICONS: Record<ResidencyStatus, typeof Globe> = {
  german_citizen: Flag,
  eu_citizen: Globe,
  non_eu_resident: Home,
  non_resident: Plane,
}

/** Statuses with an extra note (residency.notes.<status> in plan.json). */
type NotedStatus = "non_eu_resident" | "non_resident"

function hasNote(status: ResidencyStatus): status is NotedStatus {
  return status === "non_eu_resident" || status === "non_resident"
}

/******************************************************************************
                              Components
******************************************************************************/

/** Single residency option. */
function ResidencyOption(props: {
  option: (typeof RESIDENCY_STATUS_OPTIONS)[number]
  isSelected: boolean
  onSelect: () => void
}) {
  const { option, isSelected, onSelect } = props
  const { t } = useTranslation("plan")
  const Icon = RESIDENCY_ICONS[option.value]

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex items-start gap-4 rounded-lg border-2 p-5 transition-all hover:border-foreground/30 text-left w-full",
        isSelected ? "border-primary" : "border-muted",
      )}
    >
      <Icon className={cn("h-5 w-5 shrink-0 mt-0.5", "text-primary")} />
      <div className="space-y-1">
        <span className={cn("font-medium block", "text-foreground")}>
          {t(`residency.options.${option.value}`)}
        </span>
        <p className="text-sm text-muted-foreground">
          {t(`residency.descriptions.${option.value}`)}
        </p>
      </div>
    </button>
  )
}

/** Default component. Residency status selector. */
function ResidencySelector(props: IProps) {
  const { value, onChange, className } = props
  const { t } = useTranslation("plan")

  const selectedNote =
    value && hasNote(value) ? t(`residency.notes.${value}`) : null

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-lg font-semibold">{t("residency.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("residency.subtitle")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {RESIDENCY_STATUS_OPTIONS.map((option) => (
          <ResidencyOption
            key={option.value}
            option={option}
            isSelected={value === option.value}
            onSelect={() => onChange(option.value as ResidencyStatus)}
          />
        ))}
      </div>

      {selectedNote && (
        <div className="flex items-start gap-2">
          <Info className="h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-medium">{t("residency.noteTitle")}</p>
            <p className="text-muted-foreground">{selectedNote}</p>
          </div>
        </div>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ResidencySelector }
