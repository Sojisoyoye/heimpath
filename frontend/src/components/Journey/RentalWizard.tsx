/**
 * Rental Wizard Component
 * Multi-step wizard for the rental journey (behind FEATURES.rentalJourney).
 * Choosing "buying" in the first step hands over to the one-screen quick start.
 */

import { useNavigate } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight, Loader2, Sparkles } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useCreateJourney } from "@/hooks/mutations"
import type {
  JourneyCreate,
  JourneyPublic,
  JourneyType,
} from "@/models/journey"
import { BudgetInput } from "./BudgetInput"
import { JourneyGenerating } from "./JourneyGenerating"
import { JourneySummary, type WizardState } from "./JourneySummary"
import { JourneyTypeSelector } from "./JourneyTypeSelector"
import { LocationSelector } from "./LocationSelector"
import { QuickStartForm } from "./QuickStartForm"
import { ResidencySelector } from "./ResidencySelector"
import { TimelineSelector } from "./TimelineSelector"
import { WizardStepIndicator } from "./WizardStepIndicator"

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Wizard steps; `titleKey` names wizard.steps.<key> in plan.json. */
const RENTAL_WIZARD_STEPS = [
  { id: 1, titleKey: "journey" },
  { id: 2, titleKey: "location" },
  { id: 3, titleKey: "budget" },
  { id: 4, titleKey: "timeline" },
  { id: 5, titleKey: "status" },
] as const

const STORAGE_STATE_KEY = "heimpath-wizard-state"
const STORAGE_STEP_KEY = "heimpath-wizard-step"

const FIRST_STEP = 1

/******************************************************************************
                              Functions
******************************************************************************/

/** Restore the saved step, clamped to the rental wizard's range. */
function restoreStep(stored: string | null): number {
  const step = Number(stored)
  if (!Number.isInteger(step)) return FIRST_STEP
  return Math.min(Math.max(step, FIRST_STEP), RENTAL_WIZARD_STEPS.length)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Journey type choice plus the rental wizard steps. */
function RentalWizard(props: Readonly<IProps>) {
  const { className } = props
  const { t } = useTranslation("plan")
  const navigate = useNavigate()
  const createJourneyMutation = useCreateJourney()

  const [currentStep, setCurrentStep] = useState<number>(() => {
    try {
      return restoreStep(sessionStorage.getItem(STORAGE_STEP_KEY))
    } catch {
      return FIRST_STEP
    }
  })
  const [state, setState] = useState<WizardState>(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_STATE_KEY)
      const restored = stored ? (JSON.parse(stored) as WizardState) : {}
      // Buying is never persisted; drop it from older saved state too
      return restored.journeyType === "buying"
        ? { ...restored, journeyType: undefined }
        : restored
    } catch {
      return {}
    }
  })
  const [showSummary, setShowSummary] = useState(false)
  const [wizardPhase, setWizardPhase] = useState<
    "input" | "generating" | "complete"
  >("input")
  const [createdJourney, setCreatedJourney] = useState<JourneyPublic | null>(
    null,
  )

  // Buying hands over to the quick start; kept out of the rental wizard state
  const [showQuickStart, setShowQuickStart] = useState(false)
  const wizardSteps = RENTAL_WIZARD_STEPS

  // Persist selections to sessionStorage so Back navigation restores them
  useEffect(() => {
    try {
      // Only rental answers are saved; the buying choice is not persisted
      const toStore =
        state.journeyType === "buying"
          ? { ...state, journeyType: undefined }
          : state
      sessionStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(toStore))
    } catch {
      // ignore — sessionStorage unavailable
    }
  }, [state])

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_STEP_KEY, String(currentStep))
    } catch {
      // ignore — sessionStorage unavailable
    }
  }, [currentStep])

  const updateState = (updates: Partial<WizardState>) => {
    setState((prev) => ({ ...prev, ...updates }))
  }

  const handleJourneyTypeChange = (v: JourneyType) => {
    if (v === state.journeyType) return
    // Keep saved rental answers: buying does not use the wizard fields
    setCurrentStep(FIRST_STEP)
    updateState({ journeyType: v })
  }

  const canProceed = (): boolean => {
    switch (currentStep) {
      case 1:
        return !!state.journeyType
      case 2:
        return !!state.targetState
      case 3:
        // Budget is optional; use != null to avoid falsy-zero rejecting 0 as a valid value
        if (state.budgetMin != null && state.budgetMax != null) {
          return state.budgetMax >= state.budgetMin
        }
        return true
      case 4:
        return true // Timeline optional
      case 5:
        return !!state.residencyStatus
      default:
        return false
    }
  }

  const handleNext = () => {
    if (state.journeyType === "buying") {
      // Buying uses the one-screen quick start instead of wizard steps
      setShowQuickStart(true)
    } else if (currentStep < wizardSteps.length) {
      setCurrentStep((prev) => prev + 1)
    } else if (currentStep === wizardSteps.length && !showSummary) {
      setShowSummary(true)
    }
  }

  const handleBack = () => {
    if (showSummary) {
      setShowSummary(false)
    } else if (currentStep > FIRST_STEP) {
      setCurrentStep((prev) => prev - 1)
    }
  }

  const clearWizardStorage = () => {
    try {
      sessionStorage.removeItem(STORAGE_STATE_KEY)
      sessionStorage.removeItem(STORAGE_STEP_KEY)
    } catch {
      // ignore
    }
  }

  const handleSubmit = async () => {
    if (!state.targetState || !state.residencyStatus) return

    const hasGermanResidency =
      state.residencyStatus === "german_citizen" ||
      state.residencyStatus === "eu_citizen" ||
      state.residencyStatus === "non_eu_resident"

    const journeyData: JourneyCreate = {
      title: t("wizard.defaultTitle"),
      questionnaire: {
        journey_type: "rental",
        property_location: state.targetState,
        is_first_time_buyer: true,
        has_german_residency: hasGermanResidency,
        budget_euros: state.budgetMax ?? state.budgetMin,
        budget_min_euros: state.budgetMin,
        target_purchase_date: state.targetDate,
      },
    }

    try {
      const newJourney = await createJourneyMutation.mutateAsync(journeyData)
      clearWizardStorage()
      setCreatedJourney(newJourney)
      setWizardPhase("generating")
    } catch {
      // Error is handled by React Query
    }
  }

  // Steps with a confirmed selection — drives the green checkmark in the indicator
  const completedSteps = useMemo((): Set<number> => {
    const done = new Set<number>()
    if (state.journeyType) done.add(1)
    if (state.targetState) done.add(2)
    if (currentStep > 3) done.add(3) // Budget optional
    if (currentStep > 4) done.add(4) // Timeline optional
    if (state.residencyStatus) done.add(5)
    return done
  }, [state, currentStep])

  // Transition from generating animation to complete after 2 seconds
  useEffect(() => {
    if (wizardPhase !== "generating") return
    const timer = setTimeout(() => setWizardPhase("complete"), 2000)
    return () => clearTimeout(timer)
  }, [wizardPhase])

  const handleViewJourney = () => {
    if (!createdJourney) return
    navigate({
      to: "/journeys/$journeyId",
      params: { journeyId: createdJourney.id },
      search: { phase: undefined },
    })
  }

  const renderStep = () => {
    if (showSummary) {
      return <JourneySummary state={state} />
    }

    // Step 1 is always journey type selection
    if (currentStep === 1) {
      return (
        <JourneyTypeSelector
          value={state.journeyType}
          onChange={handleJourneyTypeChange}
        />
      )
    }

    switch (currentStep) {
      case 2:
        return (
          <LocationSelector
            value={state.targetState}
            onChange={(v) => updateState({ targetState: v })}
          />
        )
      case 3:
        return (
          <BudgetInput
            budgetMin={state.budgetMin}
            budgetMax={state.budgetMax}
            onBudgetMinChange={(v) => updateState({ budgetMin: v })}
            onBudgetMaxChange={(v) => updateState({ budgetMax: v })}
            isRental
          />
        )
      case 4:
        return (
          <TimelineSelector
            value={state.targetDate}
            onChange={(v) => updateState({ targetDate: v })}
            isRental
          />
        )
      case 5:
        return (
          <ResidencySelector
            value={state.residencyStatus}
            onChange={(v) => updateState({ residencyStatus: v })}
          />
        )
      default:
        return null
    }
  }

  if (showQuickStart) {
    return (
      <QuickStartForm
        className={className}
        onBack={() => setShowQuickStart(false)}
      />
    )
  }

  // Show generating/complete screen after successful submission
  if (wizardPhase !== "input" && createdJourney) {
    return (
      <JourneyGenerating
        journey={createdJourney}
        phase={wizardPhase}
        onViewJourney={handleViewJourney}
      />
    )
  }

  const isLastStep = currentStep === wizardSteps.length && !showSummary
  // The buy-or-rent choice is one calm screen: no rental step indicator yet.
  const isChoiceStep = currentStep === FIRST_STEP && !showSummary
  const isSubmitStep = showSummary

  return (
    <div className={cn("space-y-8 overflow-hidden", className)}>
      {isChoiceStep ? (
        renderStep()
      ) : (
        <>
          <WizardStepIndicator
            steps={wizardSteps
              .filter((s) => s.id >= FIRST_STEP)
              .map((s) => ({
                id: s.id,
                title: t(`wizard.steps.${s.titleKey}`),
              }))}
            currentStep={showSummary ? wizardSteps.length + 1 : currentStep}
            completedSteps={completedSteps}
          />
          <Card>
            <CardContent className="pt-6">{renderStep()}</CardContent>
          </Card>
        </>
      )}

      <div className="flex items-center justify-between gap-4">
        {isChoiceStep ? (
          <span />
        ) : (
          <Button variant="outline" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("wizard.back")}
          </Button>
        )}

        {isSubmitStep ? (
          <Button
            onClick={handleSubmit}
            disabled={createJourneyMutation.isPending}
          >
            {createJourneyMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("wizard.creating")}
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                {t("wizard.create")}
              </>
            )}
          </Button>
        ) : (
          <Button onClick={handleNext} disabled={!canProceed()}>
            {isLastStep ? t("wizard.review") : t("wizard.next")}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      {createJourneyMutation.isError && (
        <p className="text-sm text-destructive text-center">
          {t("wizard.error")}
        </p>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalWizard }
