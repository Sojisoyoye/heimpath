/**
 * Quick Start Form
 * One-screen setup for a buying plan: property use, optional location and
 * optional budget, plus optional payment / property-type chips. Everything
 * else uses defaults on the backend.
 */

import { useNavigate } from "@tanstack/react-router"
import { ArrowLeft, Building2, Euro, Home, Loader2 } from "lucide-react"
import {
  type ChangeEvent,
  type FormEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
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
import type {
  FinancingType,
  JourneyCreate,
  PropertyType,
} from "@/models/journey"

type PropertyUse = "live_in" | "rent_out"

interface IProps {
  className?: string
  /** Shown as a Back button, e.g. to return to the buy / rent choice. */
  onBack?: () => void
}

interface IChipOption<T extends string> {
  value: T
  label: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PURPOSE_OPTIONS = [
  { value: "live_in" as const, label: "Buy to live in", Icon: Home },
  { value: "rent_out" as const, label: "Buy to rent out", Icon: Building2 },
]

const FINANCING_OPTIONS: IChipOption<FinancingType>[] = [
  { value: "mortgage", label: "Mortgage" },
  { value: "cash", label: "Cash" },
]

const PROPERTY_TYPE_OPTIONS: IChipOption<PropertyType>[] = [
  { value: "apartment", label: "Apartment" },
  { value: "house", label: "House" },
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

function formatEuros(value?: number): string {
  return value != null ? value.toLocaleString("de-DE") : ""
}

/** Index in `formatted` just after its `digitCount`-th digit. */
function caretAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0
  let seen = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) seen++
    if (seen === digitCount) return i + 1
  }
  return formatted.length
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

/** Compact radio chips for an optional detail with a preselected default. */
function ChipGroup<T extends string>(props: {
  name: string
  legend: string
  options: IChipOption<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const { name, legend, options, value, onChange } = props

  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="float-left mr-1 text-sm text-muted-foreground">
        {legend}
      </legend>
      {options.map((option) => {
        const isSelected = value === option.value
        return (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-[36px] cursor-pointer items-center rounded-full border px-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              isSelected
                ? "border-primary bg-primary/5 font-medium text-primary"
                : "border-muted hover:border-primary/50",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={isSelected}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        )
      })}
    </fieldset>
  )
}

/** Default component. Three-question setup that creates the plan. */
function QuickStartForm(props: Readonly<IProps>) {
  const { className, onBack } = props
  const navigate = useNavigate()
  const createJourney = useCreateJourney()

  const [propertyUse, setPropertyUse] = useState<PropertyUse>()
  const [stateCode, setStateCode] = useState<string>()
  const [city, setCity] = useState("")
  const [budget, setBudget] = useState<number>()
  const [financingType, setFinancingType] = useState<FinancingType>("mortgage")
  const [propertyType, setPropertyType] = useState<PropertyType>("apartment")

  // Keep the caret in place when the budget is reformatted (350000 -> 350.000)
  const budgetRef = useRef<HTMLInputElement>(null)
  const pendingCaretDigits = useRef<number | null>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run after every budget reformat
  useLayoutEffect(() => {
    const el = budgetRef.current
    const digits = pendingCaretDigits.current
    if (!el || digits == null) return
    pendingCaretDigits.current = null
    if (document.activeElement !== el) return
    const pos = caretAfterDigits(el.value, digits)
    el.setSelectionRange(pos, pos)
  }, [budget])

  const handleBudgetChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value, selectionStart } = e.target
    const caret = selectionStart ?? value.length
    pendingCaretDigits.current = Math.min(
      value.slice(0, caret).replace(/\D/g, "").length,
      MAX_BUDGET_DIGITS,
    )
    setBudget(parseEuros(value))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!propertyUse) return

    const journeyData: JourneyCreate = {
      title: "My Property Journey",
      questionnaire: {
        journey_type: "buying",
        property_use: propertyUse,
        property_type: propertyType,
        financing_type: financingType,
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

          <fieldset className="space-y-2">
            <legend className="font-medium">
              Where?{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </legend>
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
          </fieldset>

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
                ref={budgetRef}
                value={formatEuros(budget)}
                onChange={handleBudgetChange}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-2" data-testid="quick-start-details">
            <ChipGroup
              name="financing-type"
              legend="Paying with:"
              options={FINANCING_OPTIONS}
              value={financingType}
              onChange={setFinancingType}
            />
            <ChipGroup
              name="property-type"
              legend="Property:"
              options={PROPERTY_TYPE_OPTIONS}
              value={propertyType}
              onChange={setPropertyType}
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!propertyUse || createJourney.isPending}
            aria-describedby={propertyUse ? undefined : "quick-start-hint"}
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

          {!propertyUse && (
            <p
              id="quick-start-hint"
              className="text-center text-sm text-muted-foreground"
            >
              Choose live in or rent out to continue.
            </p>
          )}

          {onBack && (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={onBack}
            >
              <ArrowLeft className="mr-1 h-4 w-4" />
              Back
            </Button>
          )}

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
