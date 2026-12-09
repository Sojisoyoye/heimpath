/**
 * Quick Start Form
 * One-screen setup for a buying plan: property use, optional location and
 * optional budget. Everything else uses defaults on the backend.
 */

import { useNavigate } from "@tanstack/react-router"
import { Building2, Euro, Home, Loader2 } from "lucide-react"
import { type FormEvent, useState } from "react"
import { GERMAN_STATES } from "@/common/constants"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCreateJourney } from "@/hooks/mutations"
import type { JourneyCreate } from "@/models/journey"

type PropertyUse = "live_in" | "rent_out"

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PURPOSE_OPTIONS = [
  { value: "live_in" as const, label: "Buy to live in", Icon: Home },
  { value: "rent_out" as const, label: "Buy to rent out", Icon: Building2 },
]

const NO_STATE = "none"
/** Up to EUR 999,999,999; the backend rejects larger budgets. */
const MAX_BUDGET_DIGITS = 9

/******************************************************************************
                              Functions
******************************************************************************/

/** Parse a typed amount such as "350.000" into a whole number of euros. */
function parseEuros(value: string): number | undefined {
  const digits = value.replace(/\D/g, "").slice(0, MAX_BUDGET_DIGITS)
  return digits ? Number.parseInt(digits, 10) : undefined
}

/******************************************************************************
                              Components
******************************************************************************/

/** Two large radio cards for the one required question. */
function PurposeOptions(props: {
  value?: PropertyUse
  onChange: (value: PropertyUse) => void
}) {
  const { value, onChange } = props

  return (
    <fieldset className="space-y-2">
      <legend className="font-medium">What do you want to do?</legend>
      <div className="grid grid-cols-2 gap-3">
        {PURPOSE_OPTIONS.map(({ value: optionValue, label, Icon }) => {
          const isSelected = value === optionValue
          return (
            <label
              key={optionValue}
              className={cn(
                "flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border-2 p-3 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring sm:p-4 sm:text-base",
                isSelected
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-muted hover:border-primary/50",
              )}
            >
              <input
                type="radio"
                name="property-use"
                value={optionValue}
                checked={isSelected}
                onChange={() => onChange(optionValue)}
                className="sr-only"
              />
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Default component. Three-question setup that creates the plan. */
function QuickStartForm(props: Readonly<IProps>) {
  const { className } = props
  const navigate = useNavigate()
  const createJourney = useCreateJourney()

  const [propertyUse, setPropertyUse] = useState<PropertyUse>()
  const [stateCode, setStateCode] = useState<string>()
  const [city, setCity] = useState("")
  const [budget, setBudget] = useState<number>()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!propertyUse) return

    const journeyData: JourneyCreate = {
      title: "My Property Journey",
      questionnaire: {
        journey_type: "buying",
        property_use: propertyUse,
        property_location: stateCode ?? null,
        preferred_area: city.trim() || null,
        budget_euros: budget,
      },
    }

    try {
      const journey = await createJourney.mutateAsync(journeyData)
      navigate({
        to: "/journeys/$journeyId",
        params: { journeyId: journey.id },
        search: { phase: undefined },
      })
    } catch {
      // Error message below is driven by the mutation state
    }
  }

  return (
    <Card className={cn(className, "mx-auto w-full max-w-xl")}>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <PurposeOptions value={propertyUse} onChange={setPropertyUse} />

          <div className="space-y-2">
            <p className="font-medium">
              Where?{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-start-state" className="sr-only">
                  State
                </Label>
                <Select
                  value={stateCode ?? NO_STATE}
                  onValueChange={(v) =>
                    setStateCode(v === NO_STATE ? undefined : v)
                  }
                >
                  <SelectTrigger id="quick-start-state" className="w-full">
                    <SelectValue placeholder="State" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_STATE}>Not sure yet</SelectItem>
                    {GERMAN_STATES.map((s) => (
                      <SelectItem key={s.code} value={s.code}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-start-city" className="sr-only">
                  City
                </Label>
                <Input
                  id="quick-start-city"
                  placeholder="City, e.g. Leipzig"
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="quick-start-budget" className="font-medium">
              Budget{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <div className="relative">
              <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="quick-start-budget"
                inputMode="numeric"
                placeholder="e.g. 350.000"
                value={budget != null ? budget.toLocaleString("de-DE") : ""}
                onChange={(e) => setBudget(parseEuros(e.target.value))}
                className="pl-9"
              />
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!propertyUse || createJourney.isPending}
          >
            {createJourney.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating your plan…
              </>
            ) : (
              "Create my plan"
            )}
          </Button>

          {createJourney.isError && (
            <p role="alert" className="text-center text-sm text-destructive">
              We couldn't create your plan. Please try again.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { QuickStartForm }
