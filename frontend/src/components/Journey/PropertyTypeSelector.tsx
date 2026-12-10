/**
 * Property Type Selector Component
 * Allows user to select property type for their journey
 */

import { Building, Building2, Home, MapPin, Store } from "lucide-react"
import { useTranslation } from "react-i18next"
import { PROPERTY_TYPES } from "@/common/constants"
import { cn } from "@/common/utils"
import type { PropertyType } from "@/models/journey"

interface IProps {
  value?: PropertyType
  onChange: (value: PropertyType) => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PROPERTY_ICONS: Record<PropertyType, typeof Home> = {
  apartment: Building,
  house: Home,
  multi_family: Building2,
  commercial: Store,
  land: MapPin,
}

/******************************************************************************
                              Components
******************************************************************************/

/** Single property type option. */
function PropertyOption(props: {
  type: (typeof PROPERTY_TYPES)[number]
  isSelected: boolean
  onSelect: () => void
}) {
  const { type, isSelected, onSelect } = props
  const { t } = useTranslation("plan")
  const Icon = PROPERTY_ICONS[type.value]

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border-2 p-6 transition-all hover:border-foreground/30",
        isSelected ? "border-primary" : "border-muted",
      )}
    >
      <Icon className={cn("h-5 w-5", "text-primary")} />
      <span
        className={cn("text-sm font-medium text-center", "text-foreground")}
      >
        {t(`propertyTypes.${type.value}`)}
      </span>
    </button>
  )
}

/** Default component. Property type selector grid. */
function PropertyTypeSelector(props: IProps) {
  const { value, onChange, className } = props
  const { t } = useTranslation("plan")

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-lg font-semibold">{t("propertyType.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("propertyType.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {PROPERTY_TYPES.map((type) => (
          <PropertyOption
            key={type.value}
            type={type}
            isSelected={value === type.value}
            onSelect={() => onChange(type.value as PropertyType)}
          />
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyTypeSelector }
