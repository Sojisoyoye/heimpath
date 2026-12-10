/**
 * Hidden Costs Calculator Component
 * Calculates total cost of property ownership including all fees
 */

import { Link } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  COST_DEFAULTS,
  GERMAN_STATES,
  PROPERTY_TYPES,
} from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn, formatEur } from "@/common/utils"
import { PartnerCta } from "@/components/Partners"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  useDeleteCalculation,
  useSaveCalculation,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserCalculations } from "@/hooks/queries/useCalculatorQueries"
import { isLoggedIn } from "@/hooks/useAuth"
import { track } from "@/lib/analytics"
import type {
  HiddenCostCalculation,
  HiddenCostCalculationInput,
} from "@/models/calculator"
import { CalculatorService } from "@/services/CalculatorService"
import {
  CalculatorEmptyState,
  CalculatorSection,
  KeyNumberStrip,
} from "./common/CalculatorLayout"
import { FormRow } from "./common/FormRow"
import { SaveShareSection } from "./common/SaveShareSection"
import { SavedLinkNote, useSavedFromLink } from "./common/useSavedFromLink"
import { generateHiddenCostsPdf } from "./HiddenCosts/GenerateHiddenCostsPdf"
import {
  HiddenCostsBreakdown,
  type ICostBreakdown,
} from "./HiddenCosts/HiddenCostsBreakdown"
import { SavedCalculations } from "./HiddenCosts/SavedCalculations"

interface HiddenCostsInitialValues {
  propertyPrice?: number
  state?: string
  propertyType?: string
  includeAgent?: boolean
}

interface IProps {
  className?: string
  initialValues?: HiddenCostsInitialValues
  /** Saved calculation to open on mount (?saved=<id>). */
  savedId?: string
}

/******************************************************************************
                              Types
******************************************************************************/

interface CalculatorInputs {
  propertyPrice: string
  state: string
  propertyType: string
  includeAgent: boolean
  renovationLevel: "none" | "light" | "medium" | "full"
  includeMoving: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const RENOVATION_MULTIPLIERS: Record<string, number> = {
  none: 0,
  light: 0.03, // 3% of property price
  medium: 0.08, // 8% of property price
  full: 0.15, // 15% of property price
}

const MOVING_COST_ESTIMATE = 3000 // Flat estimate for moving costs

/******************************************************************************
                              Functions
******************************************************************************/

/** Current path + query, for post-auth redirects. SSR-safe (no window on the server). */
function getRedirectPath(): string {
  if (typeof window === "undefined") return "/tools/property-cost-calculator"
  return window.location.pathname + window.location.search
}

/** Calculate all costs based on inputs. */
function calculateCosts(inputs: CalculatorInputs): ICostBreakdown | null {
  const price = parseFloat(inputs.propertyPrice.replace(/[^\d]/g, ""))
  if (Number.isNaN(price) || price <= 0) return null

  const state = GERMAN_STATES.find((s) => s.code === inputs.state)
  const transferTaxRate = state?.transferTaxRate || 5.0

  const transferTax = price * (transferTaxRate / 100)
  const notaryFee = price * (COST_DEFAULTS.NOTARY_FEE_PERCENT / 100)
  const landRegistryFee =
    price * (COST_DEFAULTS.LAND_REGISTRY_FEE_PERCENT / 100)
  const agentCommission = inputs.includeAgent
    ? price * (COST_DEFAULTS.AGENT_COMMISSION_PERCENT / 100)
    : 0
  const renovationEstimate =
    price * RENOVATION_MULTIPLIERS[inputs.renovationLevel]
  const movingCosts = inputs.includeMoving ? MOVING_COST_ESTIMATE : 0

  const totalAdditionalCosts =
    transferTax +
    notaryFee +
    landRegistryFee +
    agentCommission +
    renovationEstimate +
    movingCosts

  return {
    propertyPrice: price,
    transferTax,
    notaryFee,
    landRegistryFee,
    agentCommission,
    renovationEstimate,
    movingCosts,
    totalAdditionalCosts,
    totalCostOfOwnership: price + totalAdditionalCosts,
    additionalCostPercentage: (totalAdditionalCosts / price) * 100,
  }
}

const RENOVATION_LEVELS = new Set<string>(Object.keys(RENOVATION_MULTIPLIERS))

/** A saved calculation's inputs, in the form's shape. */
function inputsFromSaved(saved: HiddenCostCalculation): CalculatorInputs {
  return {
    propertyPrice: String(Math.round(saved.propertyPrice)),
    state: saved.stateCode,
    propertyType: saved.propertyType,
    includeAgent: saved.includeAgent,
    renovationLevel: RENOVATION_LEVELS.has(saved.renovationLevel)
      ? (saved.renovationLevel as CalculatorInputs["renovationLevel"])
      : "none",
    includeMoving: saved.includeMoving,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Build the calculator's default inputs, merging in any prefill values. */
function buildInitialInputs(
  initialValues?: HiddenCostsInitialValues,
): CalculatorInputs {
  return {
    propertyPrice: initialValues?.propertyPrice
      ? String(initialValues.propertyPrice)
      : "",
    state: initialValues?.state ?? "BY",
    propertyType: initialValues?.propertyType ?? "apartment",
    includeAgent: initialValues?.includeAgent ?? true,
    renovationLevel: "light",
    includeMoving: true,
  }
}

/** Default component. Hidden costs calculator. */
function HiddenCostsCalculator(props: IProps) {
  const { className, initialValues, savedId } = props

  const [inputs, setInputs] = useState<CalculatorInputs>(() =>
    buildInitialInputs(initialValues),
  )

  const [hasCalculated, setHasCalculated] = useState(
    () => !!initialValues?.propertyPrice,
  )
  const [isCalculating, setIsCalculating] = useState(false)
  const calculateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [saveName, setSaveName] = useState("")
  const [savedRecord, setSavedRecord] = useState<{
    id: string
    shareId?: string | null
  } | null>(null)
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)

  const authenticated = isLoggedIn()
  const saveCalculation = useSaveCalculation()
  const deleteCalculation = useDeleteCalculation()
  const { data: savedCalcs } = useUserCalculations()

  // Opened from a link (e.g. the "saved" notification): show that record.
  const savedLinkStatus = useSavedFromLink(
    savedId,
    CalculatorService.getCalculation,
    (saved) => {
      setInputs(inputsFromSaved(saved))
      setHasCalculated(true)
      setSavedRecord({ id: saved.id, shareId: saved.shareId })
    },
  )

  const costs = useMemo(() => calculateCosts(inputs), [inputs])

  const canCalculate =
    !!inputs.propertyPrice &&
    parseInt(inputs.propertyPrice, 10) > 0 &&
    !!inputs.state &&
    !!inputs.propertyType

  const updateInput = <K extends keyof CalculatorInputs>(
    key: K,
    value: CalculatorInputs[K],
  ) => {
    setInputs((prev) => ({ ...prev, [key]: value }))
    // The share control refers to the saved record, not the edited inputs
    setSavedRecord(null)
  }

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^\d]/g, "")
    updateInput("propertyPrice", value)
  }

  const handleCalculate = () => {
    setIsCalculating(true)
    calculateTimerRef.current = setTimeout(() => {
      setIsCalculating(false)
      setHasCalculated(true)
      track(ANALYTICS_EVENTS.calculatorUsed, {
        calculator: ANALYTICS_CALCULATORS.hiddenCosts,
      })
    }, 400)
  }

  // Cancel in-flight timer on unmount so state is never set after unmount.
  useEffect(() => {
    return () => {
      if (calculateTimerRef.current) clearTimeout(calculateTimerRef.current)
    }
  }, [])

  const handleReset = () => {
    if (calculateTimerRef.current) {
      clearTimeout(calculateTimerRef.current)
      calculateTimerRef.current = null
    }
    setIsCalculating(false)
    setHasCalculated(false)
    setInputs(buildInitialInputs())
    setSavedRecord(null)
  }

  const handleExport = () => {
    if (!authenticated) {
      setShowSignInPrompt(true)
      return
    }
    if (!costs) return

    const stateName =
      GERMAN_STATES.find((s) => s.code === inputs.state)?.name ?? inputs.state
    const propertyTypeLabel =
      PROPERTY_TYPES.find((t) => t.value === inputs.propertyType)?.label ??
      inputs.propertyType

    generateHiddenCostsPdf(costs, {
      state: inputs.state,
      stateName,
      propertyType: inputs.propertyType,
      propertyTypeLabel,
      renovationLevel: inputs.renovationLevel,
    })
  }

  const handleSave = () => {
    if (!costs) return
    const input: HiddenCostCalculationInput = {
      name: saveName || undefined,
      propertyPrice: costs.propertyPrice,
      stateCode: inputs.state,
      propertyType: inputs.propertyType,
      includeAgent: inputs.includeAgent,
      renovationLevel: inputs.renovationLevel,
      includeMoving: inputs.includeMoving,
    }
    saveCalculation.mutate(input, {
      onSuccess: (saved) => {
        setSaveName("")
        setSavedRecord({ id: saved.id, shareId: saved.shareId })
      },
    })
  }

  const handleDelete = (id: string) => {
    deleteCalculation.mutate(id)
  }

  const selectedState = GERMAN_STATES.find((s) => s.code === inputs.state)

  return (
    <div className={cn("space-y-10", className)}>
      <SavedLinkNote status={savedLinkStatus} />
      <CalculatorSection title="The property" flush>
        <FormRow
          htmlFor="propertyPrice"
          label="Property price (€)"
          hint="The price in the listing or your offer"
        >
          <Input
            id="propertyPrice"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 400,000"
            value={
              inputs.propertyPrice
                ? Number.parseInt(inputs.propertyPrice, 10).toLocaleString(
                    "en-GB",
                  )
                : ""
            }
            onChange={handlePriceChange}
          />
        </FormRow>

        <FormRow htmlFor="hc-state" label="German state">
          <Select
            value={inputs.state}
            onValueChange={(v) => updateInput("state", v)}
          >
            <SelectTrigger id="hc-state" className="w-full">
              <SelectValue placeholder="Select state" />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map((state) => (
                <SelectItem key={state.code} value={state.code}>
                  {state.name} ({state.transferTaxRate}% tax)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <FormRow htmlFor="hc-propertyType" label="Property type">
          <Select
            value={inputs.propertyType}
            onValueChange={(v) => updateInput("propertyType", v)}
          >
            <SelectTrigger id="hc-propertyType" className="w-full">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              {PROPERTY_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <FormRow htmlFor="hc-renovation" label="Expected renovation">
          <Select
            value={inputs.renovationLevel}
            onValueChange={(v) =>
              updateInput(
                "renovationLevel",
                v as CalculatorInputs["renovationLevel"],
              )
            }
          >
            <SelectTrigger id="hc-renovation" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None (move-in ready)</SelectItem>
              <SelectItem value="light">Light (~3%)</SelectItem>
              <SelectItem value="medium">Medium (~8%)</SelectItem>
              <SelectItem value="full">Full renovation (~15%)</SelectItem>
            </SelectContent>
          </Select>
        </FormRow>

        <FormRow
          htmlFor="includeAgent"
          label="Include agent commission"
          tooltip={`~${COST_DEFAULTS.AGENT_COMMISSION_PERCENT}% buyer's share`}
        >
          <Switch
            id="includeAgent"
            checked={inputs.includeAgent}
            onCheckedChange={(v) => updateInput("includeAgent", v)}
          />
        </FormRow>

        <FormRow
          htmlFor="includeMoving"
          label="Include moving costs"
          tooltip={`~${formatEur(MOVING_COST_ESTIMATE)} estimate`}
        >
          <Switch
            id="includeMoving"
            checked={inputs.includeMoving}
            onCheckedChange={(v) => updateInput("includeMoving", v)}
          />
        </FormRow>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button
            size="lg"
            className="px-5"
            onClick={handleCalculate}
            disabled={!canCalculate || isCalculating}
            data-primary-cta=""
          >
            {isCalculating ? "Calculating…" : "Show my total cost"}
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={handleReset}
          >
            Start again
          </Button>
        </div>
      </CalculatorSection>

      <CalculatorSection
        title="Your total cost"
        description={
          selectedState ? `For a property in ${selectedState.name}` : undefined
        }
        data-testid="hidden-costs-result"
      >
        <div aria-live="polite" className="space-y-6">
          {isCalculating && (
            <CalculatorEmptyState>Calculating your costs…</CalculatorEmptyState>
          )}
          {!isCalculating && !hasCalculated && (
            <CalculatorEmptyState>
              Enter the price and choose “Show my total cost” to see every fee.
            </CalculatorEmptyState>
          )}
          {!isCalculating && hasCalculated && !costs && (
            <CalculatorEmptyState>
              Enter a property price above zero to see the costs.
            </CalculatorEmptyState>
          )}
          {!isCalculating && hasCalculated && costs && (
            <>
              <KeyNumberStrip
                data-testid="hidden-costs-key-numbers"
                numbers={[
                  {
                    label: "On top of the price",
                    value: formatEur(costs.totalAdditionalCosts),
                    note: `${costs.additionalCostPercentage.toFixed(1)}% of the price`,
                  },
                  {
                    label: "Total you pay",
                    value: formatEur(costs.totalCostOfOwnership),
                    note: "Price and all costs",
                  },
                  {
                    label: "Transfer tax",
                    value: formatEur(costs.transferTax),
                    note: `${selectedState?.transferTaxRate ?? 5}% in ${selectedState?.name ?? "your state"}`,
                  },
                ]}
              />
              <HiddenCostsBreakdown
                costs={costs}
                transferTaxRate={selectedState?.transferTaxRate}
              />
              <div className="space-y-4">
                <Button onClick={handleExport} variant="outline">
                  Export results
                </Button>
                <SaveShareSection
                  saveName={saveName}
                  onSaveNameChange={setSaveName}
                  onSave={handleSave}
                  isSaving={saveCalculation.isPending}
                  shareKind="hidden-costs"
                  savedRecord={savedRecord}
                />

                <PartnerCta category="inspection" calculator="hidden_costs" />
                <PartnerCta category="tax" calculator="hidden_costs" />
              </div>
            </>
          )}
        </div>
      </CalculatorSection>

      {/* Saved Calculations */}
      {authenticated && savedCalcs && savedCalcs.data.length > 0 && (
        <SavedCalculations
          calculations={savedCalcs.data}
          onDelete={handleDelete}
          isDeleting={deleteCalculation.isPending}
        />
      )}

      {/* Sign-in prompt for downloading the PDF report */}
      <Dialog open={showSignInPrompt} onOpenChange={setShowSignInPrompt}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log in to download your report</DialogTitle>
            <DialogDescription>
              Create an account (or log in) to download this cost breakdown as a
              PDF.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" asChild>
              <Link to="/login" search={{ redirect: getRedirectPath() }}>
                Log in
              </Link>
            </Button>
            <Button asChild>
              <Link to="/signup" search={{ redirect: getRedirectPath() }}>
                Sign up
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HiddenCostsCalculator }
export type { HiddenCostsInitialValues }
