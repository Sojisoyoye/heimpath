/**
 * Hidden Costs Calculator Component
 * Calculates total cost of property ownership including all fees
 */

import { Link } from "@tanstack/react-router"
import {
  Calculator,
  Download,
  Euro,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react"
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
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  useDeleteCalculation,
  useSaveCalculation,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserCalculations } from "@/hooks/queries/useCalculatorQueries"
import { isLoggedIn } from "@/hooks/useAuth"
import { track } from "@/lib/analytics"
import type { HiddenCostCalculationInput } from "@/models/calculator"
import { FormRow } from "./common/FormRow"
import { SaveShareSection } from "./common/SaveShareSection"
import { generateHiddenCostsPdf } from "./HiddenCosts/GenerateHiddenCostsPdf"

interface HiddenCostsInitialValues {
  propertyPrice?: number
  state?: string
  propertyType?: string
  includeAgent?: boolean
}

interface IProps {
  className?: string
  initialValues?: HiddenCostsInitialValues
}

/******************************************************************************
                              Types
******************************************************************************/

interface CostBreakdown {
  propertyPrice: number
  transferTax: number
  notaryFee: number
  landRegistryFee: number
  agentCommission: number
  renovationEstimate: number
  movingCosts: number
  totalAdditionalCosts: number
  totalCostOfOwnership: number
  additionalCostPercentage: number
}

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

const CURRENCY_FORMATTER = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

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
function calculateCosts(inputs: CalculatorInputs): CostBreakdown | null {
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

/******************************************************************************
                              Components
******************************************************************************/

/** Cost line item display. */
function CostLineItem(props: {
  label: string
  amount: number
  percentage?: number
  highlight?: boolean
  info?: string
}) {
  const { label, amount, percentage, highlight, info } = props

  return (
    <div
      className={cn(
        "flex items-center justify-between py-2",
        highlight && "font-semibold text-lg",
      )}
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>
        {info && (
          <span className="text-xs text-muted-foreground" title={info}>
            <Info className="h-3 w-3" />
          </span>
        )}
      </div>
      <div className="text-right">
        <span className={cn(highlight && "text-blue-600")}>
          {CURRENCY_FORMATTER.format(amount)}
        </span>
        {percentage !== undefined && (
          <span className="text-xs text-muted-foreground ml-2">
            ({percentage.toFixed(1)}%)
          </span>
        )}
      </div>
    </div>
  )
}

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
  const { className, initialValues } = props

  const [inputs, setInputs] = useState<CalculatorInputs>(() =>
    buildInitialInputs(initialValues),
  )

  const [hasCalculated, setHasCalculated] = useState(
    () => !!initialValues?.propertyPrice,
  )
  const [isCalculating, setIsCalculating] = useState(false)
  const calculateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [saveName, setSaveName] = useState("")
  const [shareUrl, setShareUrl] = useState("")
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)

  const authenticated = isLoggedIn()
  const saveCalculation = useSaveCalculation()
  const deleteCalculation = useDeleteCalculation()
  const { data: savedCalcs } = useUserCalculations()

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
        if (saved.shareId) {
          const url = `${window.location.origin}/calculators?share=${saved.shareId}`
          setShareUrl(url)
        }
      },
    })
  }

  const handleCopyShareUrl = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl)
    }
  }

  const handleDelete = (id: string) => {
    deleteCalculation.mutate(id)
  }

  const selectedState = GERMAN_STATES.find((s) => s.code === inputs.state)

  return (
    <>
      <div className={cn("grid gap-6 lg:grid-cols-2", className)}>
        {/* Input Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Hidden Costs Calculator
            </CardTitle>
            <CardDescription>
              Calculate the true cost of buying property in Germany
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Property Price */}
            <FormRow htmlFor="propertyPrice" label="Property Price">
              <div className="relative">
                <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="propertyPrice"
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter property price"
                  value={
                    inputs.propertyPrice
                      ? parseInt(inputs.propertyPrice, 10).toLocaleString(
                          "de-DE",
                        )
                      : ""
                  }
                  onChange={handlePriceChange}
                  className="pl-9"
                />
              </div>
            </FormRow>

            {/* State Selection */}
            <FormRow label="German State">
              <Select
                value={inputs.state}
                onValueChange={(v) => updateInput("state", v)}
              >
                <SelectTrigger className="w-full">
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

            {/* Property Type */}
            <FormRow label="Property Type">
              <Select
                value={inputs.propertyType}
                onValueChange={(v) => updateInput("propertyType", v)}
              >
                <SelectTrigger className="w-full">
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

            {/* Renovation Level */}
            <FormRow label="Expected Renovation">
              <Select
                value={inputs.renovationLevel}
                onValueChange={(v) =>
                  updateInput(
                    "renovationLevel",
                    v as CalculatorInputs["renovationLevel"],
                  )
                }
              >
                <SelectTrigger className="w-full">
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

            {/* Agent Commission Toggle */}
            <FormRow
              htmlFor="includeAgent"
              label="Include Agent Commission"
              tooltip={`~${COST_DEFAULTS.AGENT_COMMISSION_PERCENT}% buyer's share`}
            >
              <Switch
                id="includeAgent"
                checked={inputs.includeAgent}
                onCheckedChange={(v) => updateInput("includeAgent", v)}
              />
            </FormRow>

            {/* Moving Costs Toggle */}
            <FormRow
              htmlFor="includeMoving"
              label="Include Moving Costs"
              tooltip={`~${CURRENCY_FORMATTER.format(MOVING_COST_ESTIMATE)} estimate`}
            >
              <Switch
                id="includeMoving"
                checked={inputs.includeMoving}
                onCheckedChange={(v) => updateInput("includeMoving", v)}
              />
            </FormRow>

            <div className="flex gap-2">
              <Button
                onClick={handleCalculate}
                disabled={!canCalculate || isCalculating}
                className="flex-1 gap-2"
              >
                {isCalculating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Calculating...
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4" />
                    Calculate
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={handleReset} className="gap-2">
                <RefreshCw className="h-4 w-4" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results Section */}
        <Card>
          <CardHeader>
            <CardTitle>Cost Breakdown</CardTitle>
            <CardDescription>
              {selectedState
                ? `Costs for property in ${selectedState.name}`
                : "Select a state to see costs"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isCalculating ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Loader2 className="mb-4 h-12 w-12 animate-spin text-muted-foreground" />
                <p className="text-muted-foreground">
                  Calculating your costs...
                </p>
              </div>
            ) : !hasCalculated ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Calculator className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-muted-foreground">
                  Fill in your property details and click Calculate
                </p>
              </div>
            ) : costs ? (
              <div className="space-y-4">
                <CostLineItem
                  label="Property Price"
                  amount={costs.propertyPrice}
                />

                <Separator />

                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Transaction Costs
                  </p>
                  <CostLineItem
                    label={`Transfer Tax (${selectedState?.transferTaxRate}%)`}
                    amount={costs.transferTax}
                    percentage={(costs.transferTax / costs.propertyPrice) * 100}
                    info="Grunderwerbsteuer (Property Transfer Tax) - varies by state"
                  />
                  <CostLineItem
                    label="Notary Fee"
                    amount={costs.notaryFee}
                    percentage={(costs.notaryFee / costs.propertyPrice) * 100}
                    info="Required for all property transactions"
                  />
                  <CostLineItem
                    label="Land Registry Fee"
                    amount={costs.landRegistryFee}
                    percentage={
                      (costs.landRegistryFee / costs.propertyPrice) * 100
                    }
                    info="Grundbucheintragung (Land Registry Registration)"
                  />
                  {costs.agentCommission > 0 && (
                    <CostLineItem
                      label="Agent Commission"
                      amount={costs.agentCommission}
                      percentage={
                        (costs.agentCommission / costs.propertyPrice) * 100
                      }
                      info="Buyer's share of Maklergebühr (agent commission)"
                    />
                  )}
                </div>

                {(costs.renovationEstimate > 0 || costs.movingCosts > 0) && (
                  <>
                    <Separator />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        Additional Costs
                      </p>
                      {costs.renovationEstimate > 0 && (
                        <CostLineItem
                          label="Renovation Estimate"
                          amount={costs.renovationEstimate}
                          percentage={
                            (costs.renovationEstimate / costs.propertyPrice) *
                            100
                          }
                        />
                      )}
                      {costs.movingCosts > 0 && (
                        <CostLineItem
                          label="Moving Costs"
                          amount={costs.movingCosts}
                        />
                      )}
                    </div>
                  </>
                )}

                <Separator />

                <CostLineItem
                  label="Total Additional Costs"
                  amount={costs.totalAdditionalCosts}
                  percentage={costs.additionalCostPercentage}
                  highlight
                />

                <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold">
                      Total Cost of Ownership
                    </span>
                    <span className="text-2xl font-bold text-blue-600">
                      {CURRENCY_FORMATTER.format(costs.totalCostOfOwnership)}
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handleExport}
                  variant="outline"
                  className="w-full gap-2"
                >
                  <Download className="h-4 w-4" />
                  Export Results
                </Button>

                <SaveShareSection
                  saveName={saveName}
                  onSaveNameChange={setSaveName}
                  onSave={handleSave}
                  isSaving={saveCalculation.isPending}
                  shareUrl={shareUrl}
                  onCopyShareUrl={handleCopyShareUrl}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Calculator className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-muted-foreground">
                  Enter a valid property price to see the cost breakdown
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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
            <DialogTitle>Sign in to download your report</DialogTitle>
            <DialogDescription>
              Create a free account (or log in) to download this cost breakdown
              as a PDF.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" asChild>
              <Link to="/login" search={{ redirect: getRedirectPath() }}>
                Log In
              </Link>
            </Button>
            <Button asChild>
              <Link to="/signup" search={{ redirect: getRedirectPath() }}>
                Sign Up Free
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Saved calculations list. */
function SavedCalculations(props: {
  calculations: {
    id: string
    name?: string
    shareId?: string
    propertyPrice: number
    stateCode: string
    totalAdditionalCosts: number
    totalCostOfOwnership: number
    createdAt: string
  }[]
  onDelete: (id: string) => void
  isDeleting: boolean
}) {
  const { calculations, onDelete, isDeleting } = props

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="text-lg">Saved Calculations</CardTitle>
        <CardDescription>
          Your previously saved cost calculations
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {calculations.map((calc) => {
            const stateName =
              GERMAN_STATES.find((s) => s.code === calc.stateCode)?.name ||
              calc.stateCode
            return (
              <div
                key={calc.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">
                    {calc.name ||
                      `${stateName} - ${CURRENCY_FORMATTER.format(calc.propertyPrice)}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Total:{" "}
                    {CURRENCY_FORMATTER.format(calc.totalCostOfOwnership)}
                    {" · "}
                    {new Date(calc.createdAt).toLocaleDateString("de-DE")}
                  </p>
                </div>
                <div className="flex items-center gap-1 ml-2">
                  {calc.shareId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const url = `${window.location.origin}/calculators?share=${calc.shareId}`
                        navigator.clipboard.writeText(url)
                      }}
                      title="Copy share link"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(calc.id)}
                    disabled={isDeleting}
                    className="text-destructive hover:text-destructive"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HiddenCostsCalculator }
export type { HiddenCostsInitialValues }
