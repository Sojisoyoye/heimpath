/**
 * Timeline Selector Component
 * Allows user to set target date for their property purchase
 */

import { Calendar, Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn, formatDate } from "@/common/utils"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface IProps {
  value?: string
  onChange: (value: string | undefined) => void
  isRental?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Preset lengths in months; labels are timeline.presets.m<months>. */
const TIMELINE_PRESETS = [3, 6, 12, 24] as const

/******************************************************************************
                              Functions
******************************************************************************/

/** Get date string for X months from now. */
function getDateInMonths(months: number): string {
  const date = new Date()
  date.setMonth(date.getMonth() + months)
  return date.toISOString().split("T")[0]
}

/** Get minimum date (today). */
function getMinDate(): string {
  return new Date().toISOString().split("T")[0]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Timeline preset button. */
function PresetButton(props: {
  label: string
  isSelected: boolean
  onClick: () => void
}) {
  const { label, isSelected, onClick } = props

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-medium transition-all",
        isSelected
          ? "border border-primary text-foreground"
          : "border hover:bg-muted text-foreground",
      )}
    >
      {label}
    </button>
  )
}

/** Default component. Timeline selector with presets and date picker. */
function TimelineSelector(props: Readonly<IProps>) {
  const { value, onChange, isRental = false, className } = props
  const { t } = useTranslation("plan")

  const handlePresetClick = (months: number) => {
    onChange(getDateInMonths(months))
  }

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value || undefined)
  }

  const handleClear = () => {
    onChange(undefined)
  }

  // Check which preset matches the current value
  const getSelectedPreset = (): number | null => {
    if (!value) return null
    for (const months of TIMELINE_PRESETS) {
      const presetDate = getDateInMonths(months)
      // Allow 7 days tolerance for matching
      const diff = Math.abs(
        new Date(value).getTime() - new Date(presetDate).getTime(),
      )
      if (diff < 7 * 24 * 60 * 60 * 1000) {
        return months
      }
    }
    return null
  }

  const selectedPreset = getSelectedPreset()

  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-lg font-semibold">
          {isRental ? t("timeline.titleRental") : t("timeline.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {isRental ? t("timeline.subtitleRental") : t("timeline.subtitle")}
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label className="text-sm text-muted-foreground mb-3 block">
            {t("timeline.quickSelect")}
          </Label>
          <div className="flex flex-wrap gap-2">
            {TIMELINE_PRESETS.map((months) => (
              <PresetButton
                key={months}
                label={t(`timeline.presets.m${months}`)}
                isSelected={selectedPreset === months}
                onClick={() => handlePresetClick(months)}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="targetDate">{t("timeline.specificDate")}</Label>
          <div className="relative max-w-xs">
            <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="targetDate"
              type="date"
              min={getMinDate()}
              value={value || ""}
              onChange={handleDateChange}
              className="pl-9"
            />
          </div>
        </div>

        {value && (
          <div className="flex items-center gap-4">
            <p className="text-sm">
              {t("timeline.targetDate")}{" "}
              <span className="font-medium">
                {formatDate(value, { month: "long", year: "numeric" })}
              </span>
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="text-sm text-muted-foreground hover:text-foreground underline"
            >
              {t("timeline.clear")}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2">
        <Info className="h-5 w-5 shrink-0 text-primary" />
        <div className="text-sm">
          <p className="font-medium">{t("timeline.typicalTitle")}</p>
          <p className="text-muted-foreground">
            {isRental ? t("timeline.typicalRental") : t("timeline.typical")}
          </p>
        </div>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TimelineSelector }
