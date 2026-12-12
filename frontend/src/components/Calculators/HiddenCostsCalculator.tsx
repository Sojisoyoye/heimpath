/**
 * Hidden Costs Calculator Component
 * Calculates total cost of property ownership including all fees
 */

import { Link } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  COST_DEFAULTS,
  DEFAULT_STATE_CODE,
  GERMAN_STATES,
  PROPERTY_TYPES,
} from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn, formatEur } from "@/common/utils"
import {
  formatNumber,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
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
import { CalculatorActions } from "./common/CalculatorActions"
import {
  CalculatorEmptyState,
  CalculatorSection,
  KeyNumberStrip,
} from "./common/CalculatorLayout"
import { FormRow } from "./common/FormRow"
import { OptionSelect } from "./common/OptionSelect"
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

/** Select values in display order; labels are in calculators.json. */
const STATE_CODES: readonly string[] = GERMAN_STATES.map((s) => s.code)

type PropertyType = (typeof PROPERTY_TYPES)[number]["value"]

const PROPERTY_TYPE_VALUES: readonly string[] = PROPERTY_TYPES.map(
  (type) => type.value,
)

function isPropertyType(value: string): value is PropertyType {
  return PROPERTY_TYPE_VALUES.includes(value)
}

const RENOVATION_OPTIONS: CalculatorInputs["renovationLevel"][] = [
  "none",
  "light",
  "medium",
  "full",
]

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
    state: initialValues?.state ?? DEFAULT_STATE_CODE,
    propertyType: initialValues?.propertyType ?? "apartment",
    includeAgent: initialValues?.includeAgent ?? true,
    renovationLevel: "light",
    includeMoving: true,
  }
}

/** Default component. Hidden costs calculator. */
function HiddenCostsCalculator(props: IProps) {
  const { className, initialValues, savedId } = props
  const { t } = useTranslation("calculators")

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
    const propertyTypeLabel = isPropertyType(inputs.propertyType)
      ? t(`common.propertyTypes.${inputs.propertyType}`)
      : inputs.propertyType

    void generateHiddenCostsPdf(costs, {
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
      <CalculatorSection title={t("hiddenCosts.propertySection")} flush>
        <FormRow
          htmlFor="propertyPrice"
          label={t("hiddenCosts.priceLabel")}
          hint={t("hiddenCosts.priceHint")}
        >
          <Input
            id="propertyPrice"
            type="text"
            inputMode="numeric"
            placeholder={t("hiddenCosts.pricePlaceholder")}
            value={
              inputs.propertyPrice
                ? formatNumber(Number.parseInt(inputs.propertyPrice, 10))
                : ""
            }
            onChange={handlePriceChange}
          />
        </FormRow>

        <FormRow htmlFor="hc-state" label={t("hiddenCosts.stateLabel")}>
          <OptionSelect
            id="hc-state"
            value={inputs.state}
            onChange={(v) => updateInput("state", v)}
            options={STATE_CODES}
            getLabel={(code) => {
              const state = GERMAN_STATES.find((s) => s.code === code)
              return t("hiddenCosts.stateOption", {
                name: state?.name ?? code,
                rate: formatRate(state?.transferTaxRate ?? 0),
              })
            }}
            placeholder={t("hiddenCosts.statePlaceholder")}
          />
        </FormRow>

        <FormRow
          htmlFor="hc-propertyType"
          label={t("hiddenCosts.propertyTypeLabel")}
        >
          <OptionSelect
            id="hc-propertyType"
            value={inputs.propertyType}
            onChange={(v) => updateInput("propertyType", v)}
            options={PROPERTY_TYPE_VALUES}
            getLabel={(v) => t(`common.propertyTypes.${v as PropertyType}`)}
            placeholder={t("hiddenCosts.propertyTypePlaceholder")}
          />
        </FormRow>

        <FormRow
          htmlFor="hc-renovation"
          label={t("hiddenCosts.renovationLabel")}
        >
          <OptionSelect
            id="hc-renovation"
            value={inputs.renovationLevel}
            onChange={(v) => updateInput("renovationLevel", v)}
            options={RENOVATION_OPTIONS}
            getLabel={(v) => t(`hiddenCosts.renovation.${v}`)}
          />
        </FormRow>

        <FormRow
          htmlFor="includeAgent"
          label={t("hiddenCosts.agentLabel")}
          tooltip={t("hiddenCosts.agentTooltip", {
            rate: formatRate(COST_DEFAULTS.AGENT_COMMISSION_PERCENT),
          })}
        >
          <Switch
            id="includeAgent"
            aria-label={t("hiddenCosts.agentLabel")}
            checked={inputs.includeAgent}
            onCheckedChange={(v) => updateInput("includeAgent", v)}
          />
        </FormRow>

        <FormRow
          htmlFor="includeMoving"
          label={t("hiddenCosts.movingLabel")}
          tooltip={t("hiddenCosts.movingTooltip", {
            amount: formatEur(MOVING_COST_ESTIMATE),
          })}
        >
          <Switch
            id="includeMoving"
            aria-label={t("hiddenCosts.movingLabel")}
            checked={inputs.includeMoving}
            onCheckedChange={(v) => updateInput("includeMoving", v)}
          />
        </FormRow>

        <CalculatorActions
          submitLabel={
            isCalculating
              ? t("hiddenCosts.calculating")
              : t("hiddenCosts.submit")
          }
          onSubmit={handleCalculate}
          submitDisabled={!canCalculate || isCalculating}
          onReset={handleReset}
        />
      </CalculatorSection>

      <CalculatorSection
        title={t("hiddenCosts.resultTitle")}
        description={
          selectedState
            ? t("hiddenCosts.resultDescription", { state: selectedState.name })
            : undefined
        }
        data-testid="hidden-costs-result"
      >
        <div aria-live="polite" className="space-y-6">
          {isCalculating && (
            <CalculatorEmptyState>
              {t("hiddenCosts.calculatingCosts")}
            </CalculatorEmptyState>
          )}
          {!isCalculating && !hasCalculated && (
            <CalculatorEmptyState>
              {t("hiddenCosts.emptyState")}
            </CalculatorEmptyState>
          )}
          {!isCalculating && hasCalculated && !costs && (
            <CalculatorEmptyState>
              {t("hiddenCosts.invalidPrice")}
            </CalculatorEmptyState>
          )}
          {!isCalculating && hasCalculated && costs && (
            <>
              <KeyNumberStrip
                data-testid="hidden-costs-key-numbers"
                numbers={[
                  {
                    label: t("hiddenCosts.onTop"),
                    value: formatEur(costs.totalAdditionalCosts),
                    note: t("hiddenCosts.onTopNote", {
                      percent: PERCENT_FORMATTER.format(
                        costs.additionalCostPercentage / 100,
                      ),
                    }),
                  },
                  {
                    label: t("hiddenCosts.total"),
                    value: formatEur(costs.totalCostOfOwnership),
                    note: t("hiddenCosts.totalNote"),
                  },
                  {
                    label: t("hiddenCosts.transferTax"),
                    value: formatEur(costs.transferTax),
                    note: t("hiddenCosts.transferTaxNote", {
                      rate: formatRate(selectedState?.transferTaxRate ?? 5),
                      state: selectedState?.name ?? t("hiddenCosts.yourState"),
                    }),
                  },
                ]}
              />
              <HiddenCostsBreakdown
                costs={costs}
                transferTaxRate={selectedState?.transferTaxRate}
              />
              <div className="space-y-4">
                <Button onClick={handleExport} variant="outline">
                  {t("common.exportResults")}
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
            <DialogTitle>{t("hiddenCosts.signIn.title")}</DialogTitle>
            <DialogDescription>
              {t("hiddenCosts.signIn.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" asChild>
              <Link to="/login" search={{ redirect: getRedirectPath() }}>
                {t("hiddenCosts.signIn.login")}
              </Link>
            </Button>
            <Button asChild>
              <Link to="/signup" search={{ redirect: getRedirectPath() }}>
                {t("hiddenCosts.signIn.signup")}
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
