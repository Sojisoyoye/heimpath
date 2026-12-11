/**
 * Property Evaluation mini-preview
 * Unlike the other two tabs, this collects inputs only — no inline result.
 * The full evaluation (and its account-gated detail) lives on the
 * destination page, not here.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { DEFAULT_STATE_CODE, GERMAN_STATES } from "@/common/constants"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property Evaluation tab preview — inputs only. */
function PropertyEvaluationPreview() {
  const { t } = useTranslation("landing")
  const [propertyPrice, setPropertyPrice] = useState("350000")
  const [squareMeters, setSquareMeters] = useState("75")
  const [monthlyRent, setMonthlyRent] = useState("900")
  const [state, setState] = useState(DEFAULT_STATE_CODE)

  const price = Number.parseFloat(propertyPrice) || 0
  const size = Number.parseFloat(squareMeters) || 0
  const rent = Number.parseFloat(monthlyRent) || 0

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="space-y-5">
        <p className="text-sm text-muted-foreground">
          {t("calculators.evaluation.intro")}
        </p>

        <div className="space-y-1.5">
          <Label
            htmlFor="pe-price"
            className="text-xs font-medium text-muted-foreground"
          >
            {t("calculators.propertyPrice")}
          </Label>
          <Input
            id="pe-price"
            inputMode="numeric"
            className="h-11"
            value={propertyPrice}
            onChange={(e) =>
              setPropertyPrice(e.target.value.replace(/[^\d]/g, ""))
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-x-3">
          <div className="space-y-1.5">
            <Label
              htmlFor="pe-size"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("calculators.evaluation.livingSpace")}
            </Label>
            <Input
              id="pe-size"
              inputMode="numeric"
              className="h-11"
              value={squareMeters}
              onChange={(e) =>
                setSquareMeters(e.target.value.replace(/[^\d]/g, ""))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="pe-rent"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("calculators.evaluation.monthlyRent")}
            </Label>
            <Input
              id="pe-rent"
              inputMode="numeric"
              className="h-11"
              value={monthlyRent}
              onChange={(e) =>
                setMonthlyRent(e.target.value.replace(/[^\d]/g, ""))
              }
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="pe-state"
            className="text-xs font-medium text-muted-foreground"
          >
            {t("calculators.state")}
          </Label>
          <Select value={state} onValueChange={setState}>
            <SelectTrigger id="pe-state" className="h-11 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map((s) => (
                <SelectItem key={s.code} value={s.code}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button className="w-full gap-2" variant="outline" asChild>
        <Link
          to="/tools/roi-calculator"
          search={{
            purchasePrice: price || undefined,
            state,
            squareMeters: size || undefined,
            monthlyRent: rent || undefined,
          }}
        >
          {t("calculators.evaluation.submit")}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyEvaluationPreview }
