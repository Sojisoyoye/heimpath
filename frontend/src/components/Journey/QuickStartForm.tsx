/**
 * Quick Start Form
 * One-screen setup for a buying plan: property use, optional location and
 * optional budget, plus optional payment / property-type chips. Everything
 * else uses defaults on the backend.
 */

import { useNavigate } from "@tanstack/react-router"
import { ArrowLeft, Euro, Loader2 } from "lucide-react"
import {
  type ChangeEvent,
  type FormEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { cn } from "@/common/utils"
import { formatNumber } from "@/common/utils/formatters"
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

type ChipFinancing = Extract<FinancingType, "mortgage" | "cash">
type ChipPropertyType = Extract<PropertyType, "apartment" | "house">

/******************************************************************************
                              Constants
******************************************************************************/

/** Option values; labels come from plan.json when rendering. */
const PURPOSE_OPTIONS: PropertyUse[] = ["live_in", "rent_out"]

const FINANCING_OPTIONS: ChipFinancing[] = ["mortgage", "cash"]

const PROPERTY_TYPE_OPTIONS: ChipPropertyType[] = ["apartment", "house"]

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
  return value != null ? formatNumber(value) : ""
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
  const { t } = useTranslation("plan")

  return (
    <fieldset className="space-y-2">
      <legend className="font-medium">{t("quickStart.purposeLegend")}</legend>
      <div className="grid grid-cols-2 gap-3">
        {PURPOSE_OPTIONS.map((optionValue) => {
          const isSelected = value === optionValue
          return (
            <label
              key={optionValue}
              className={cn(
                "flex min-h-[52px] cursor-pointer items-center rounded-md border px-4 py-3 text-[15px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                isSelected
                  ? "border-foreground font-medium shadow-[inset_0_0_0_1px_var(--foreground)]"
                  : "border-border hover:bg-muted",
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
              {t(`quickStart.purpose.${optionValue}`)}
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
      <legend className="float-left mr-1 w-24 text-sm text-muted-foreground">
        {legend}
      </legend>
      {options.map((option) => {
        const isSelected = value === option.value
        return (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-[36px] cursor-pointer items-center rounded-md border px-3 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              isSelected
                ? "border-foreground font-medium text-foreground"
                : "border-border text-muted-foreground hover:bg-muted",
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
  const { t } = useTranslation("plan")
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
      title: t("quickStart.defaultTitle"),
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
    <div className={cn(className, "w-full max-w-xl")}>
      <form onSubmit={handleSubmit} className="space-y-7">
        <PurposeOptions value={propertyUse} onChange={setPropertyUse} />

        <fieldset className="space-y-2">
          <legend className="font-medium">
            {t("quickStart.where")}{" "}
            <span className="font-normal text-muted-foreground">
              {t("quickStart.optional")}
            </span>
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="quick-start-state" className="sr-only">
                {t("quickStart.state")}
              </Label>
              <Select
                value={stateCode ?? NO_STATE}
                onValueChange={(v) =>
                  setStateCode(v === NO_STATE ? undefined : v)
                }
              >
                <SelectTrigger id="quick-start-state" className="w-full">
                  <SelectValue placeholder={t("quickStart.state")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STATE}>
                    {t("quickStart.notSure")}
                  </SelectItem>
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
                {t("quickStart.city")}
              </Label>
              <Input
                id="quick-start-city"
                placeholder={t("quickStart.cityPlaceholder")}
                maxLength={100}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="quick-start-budget" className="font-medium">
            {t("quickStart.budget")}{" "}
            <span className="font-normal text-muted-foreground">
              {t("quickStart.optional")}
            </span>
          </Label>
          <div className="relative">
            <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="quick-start-budget"
              inputMode="numeric"
              placeholder={t("quickStart.budgetPlaceholder")}
              ref={budgetRef}
              value={formatEuros(budget)}
              onChange={handleBudgetChange}
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-3" data-testid="quick-start-details">
          <ChipGroup
            name="financing-type"
            legend={t("quickStart.payingWith")}
            options={FINANCING_OPTIONS.map(
              (value): IChipOption<FinancingType> => ({
                value,
                label: t(`quickStart.financing.${value}`),
              }),
            )}
            value={financingType}
            onChange={setFinancingType}
          />
          <ChipGroup
            name="property-type"
            legend={t("quickStart.property")}
            options={PROPERTY_TYPE_OPTIONS.map(
              (value): IChipOption<PropertyType> => ({
                value,
                label: t(`propertyNouns.${value}`),
              }),
            )}
            value={propertyType}
            onChange={setPropertyType}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          className="h-12 w-full px-4 text-[15px] sm:h-10 sm:w-auto sm:px-6 sm:text-sm"
          data-primary-cta
          disabled={!propertyUse || createJourney.isPending}
          aria-describedby={propertyUse ? undefined : "quick-start-hint"}
        >
          {createJourney.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t("quickStart.creating")}
            </>
          ) : (
            t("quickStart.create")
          )}
        </Button>

        {!propertyUse && (
          <p id="quick-start-hint" className="text-sm text-ink-3">
            {t("quickStart.hint")}
          </p>
        )}

        {onBack && (
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 text-muted-foreground"
            onClick={onBack}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            {t("quickStart.back")}
          </Button>
        )}

        {createJourney.isError && (
          <p role="alert" className="text-sm text-destructive">
            {t("quickStart.error")}
          </p>
        )}
      </form>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { QuickStartForm }
