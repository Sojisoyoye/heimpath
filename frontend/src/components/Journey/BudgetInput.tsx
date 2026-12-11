/**
 * Budget Input Component
 * Allows user to set budget range for their property search
 */

import { Euro } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { formatNumber } from "@/common/utils/formatters"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface IProps {
  budgetMin?: number
  budgetMax?: number
  onBudgetMinChange: (value: number | undefined) => void
  onBudgetMaxChange: (value: number | undefined) => void
  isRental?: boolean
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Parse currency string to number. */
function parseCurrency(value: string): number | undefined {
  const cleaned = value.replace(/[^\d]/g, "")
  const num = parseInt(cleaned, 10)
  return Number.isNaN(num) ? undefined : num
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Budget range input. */
function BudgetInput(props: Readonly<IProps>) {
  const {
    budgetMin,
    budgetMax,
    onBudgetMinChange,
    onBudgetMaxChange,
    isRental = false,
    className,
  } = props
  const { t } = useTranslation("plan")

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onBudgetMinChange(parseCurrency(e.target.value))
  }

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onBudgetMaxChange(parseCurrency(e.target.value))
  }

  const label = isRental ? t("budget.labelRental") : t("budget.label")
  const minPlaceholder = isRental ? t("budget.minRental") : t("budget.min")
  const maxPlaceholder = isRental ? t("budget.maxRental") : t("budget.max")

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-lg font-semibold">
          {isRental ? t("budget.titleRental") : t("budget.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {isRental ? t("budget.subtitleRental") : t("budget.subtitle")}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">{label}</Label>
        <div className="grid grid-cols-2 gap-3">
          <div className="relative">
            <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="budgetMin"
              type="text"
              inputMode="numeric"
              placeholder={minPlaceholder}
              value={budgetMin != null ? formatNumber(budgetMin) : ""}
              onChange={handleMinChange}
              className="pl-9"
            />
          </div>
          <div className="relative">
            <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="budgetMax"
              type="text"
              inputMode="numeric"
              placeholder={maxPlaceholder}
              value={budgetMax != null ? formatNumber(budgetMax) : ""}
              onChange={handleMaxChange}
              className="pl-9"
            />
          </div>
        </div>
        {budgetMin != null && budgetMax != null && budgetMin > budgetMax && (
          <p className="text-sm text-destructive">{t("budget.invalid")}</p>
        )}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BudgetInput }
