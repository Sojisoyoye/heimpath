/**
 * Evaluation Inputs
 * Step 1 of the evaluate flow, "Check an apartment": one column of plain sections
 * (The apartment, Rent, Running costs, Loan) and one primary, "See the result".
 */

import { type FormEvent, type ReactNode, useState } from "react"
import { useTranslation } from "react-i18next"

import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Button } from "@/components/ui/button"
import type { ListingExtraction } from "@/models/propertyEvaluation"
import {
  FinancingSection,
  ImportListingDialog,
  LockedImportDialog,
  OperatingCostsSection,
  PropertyInfoSection,
  RentSection,
} from "../sections"
import type {
  FinancingInputs,
  OperatingCostsInputs,
  PropertyEvaluationState,
  PropertyInfoInputs,
  RentInputs,
} from "../types"
import { type ImportSummary, ImportSummaryNote } from "./ImportSummaryNote"

interface IProps {
  state: PropertyEvaluationState
  isOwnerOccupier: boolean
  /** Cold rent from the last result, for the running-costs share. */
  coldRentMonthly: number
  /** Fallback state code for market data before one is picked. */
  initialStateCode?: string
  canImport: boolean
  importSummary: ImportSummary | null
  /** Render the "Check an apartment" title (off when the page has its own). */
  showTitle: boolean
  headingLevel: 1 | 2
  /** Receives the step heading, focused when coming back from the result. */
  headingRef?: (element: HTMLHeadingElement | null) => void
  onPropertyInfo: (updates: Partial<PropertyInfoInputs>) => void
  onRent: (updates: Partial<RentInputs>) => void
  onOperatingCosts: (updates: Partial<OperatingCostsInputs>) => void
  onFinancing: (updates: Partial<FinancingInputs>) => void
  onImported: (extraction: ListingExtraction, listingUrl: string) => void
  onDismissImport: () => void
  onReset: () => void
  onSubmit: () => void
  /** Saved properties, under the form. */
  children?: ReactNode
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Buying costs as a percentage of the price. */
function totalInvestmentFor(state: PropertyEvaluationState): number {
  const p = state.propertyInfo
  const costsPercent =
    p.brokerFeePercent +
    p.notaryFeePercent +
    p.landRegistryFeePercent +
    p.transferTaxPercent
  return p.purchasePrice * (1 + costsPercent / 100)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The inputs step. */
function EvaluationInputs(props: IProps) {
  const {
    state,
    isOwnerOccupier,
    coldRentMonthly,
    initialStateCode,
    canImport,
    importSummary,
    showTitle,
    headingLevel,
    headingRef,
    onPropertyInfo,
    onRent,
    onOperatingCosts,
    onFinancing,
    onImported,
    onDismissImport,
    onReset,
    onSubmit,
    children,
  } = props
  const { t } = useTranslation(["evaluate", "calculators"])
  const [showError, setShowError] = useState(false)
  const isValid =
    state.propertyInfo.purchasePrice > 0 && state.propertyInfo.squareMeters > 0
  const Heading = headingLevel === 1 ? "h1" : "h2"

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!isValid) {
      setShowError(true)
      // Take the user to the first field that needs a value.
      const firstInvalid =
        state.propertyInfo.squareMeters > 0 ? "purchasePrice" : "squareMeters"
      document.getElementById(firstInvalid)?.focus()
      return
    }
    setShowError(false)
    onSubmit()
  }

  return (
    <div className="mx-auto max-w-[640px]" data-testid="evaluation-inputs">
      {!showTitle && (
        // The page has its own title; this one is for screen readers and
        // the focus target when coming back from the result.
        <h2 ref={headingRef} tabIndex={-1} className="sr-only">
          {t("evaluate:form.srHeading")}
        </h2>
      )}
      {showTitle && (
        <div className="mb-6">
          <Heading
            ref={headingRef}
            tabIndex={-1}
            className="text-[28px] font-semibold leading-tight tracking-[-0.02em] outline-none sm:text-[32px]"
          >
            {t("evaluate:form.title")}
          </Heading>
          <p className="mt-1 text-muted-foreground">
            {isOwnerOccupier
              ? t("evaluate:form.introOwner")
              : t("evaluate:form.introInvestor")}
          </p>
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {canImport ? (
          <ImportListingDialog onImported={onImported} />
        ) : (
          <LockedImportDialog />
        )}
        <Button
          type="button"
          variant="ghost"
          className="text-muted-foreground"
          onClick={onReset}
        >
          {t("calculators:common.startAgain")}
        </Button>
      </div>
      {importSummary && (
        <div className="mb-6">
          <ImportSummaryNote
            summary={importSummary}
            onDismiss={onDismissImport}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-10">
        <PropertyInfoSection
          values={state.propertyInfo}
          onChange={onPropertyInfo}
          errors={
            showError
              ? {
                  squareMeters:
                    state.propertyInfo.squareMeters > 0
                      ? undefined
                      : t("evaluate:form.errorSquareMeters"),
                  purchasePrice:
                    state.propertyInfo.purchasePrice > 0
                      ? undefined
                      : t("evaluate:form.errorPurchasePrice"),
                }
              : undefined
          }
        />
        {!isOwnerOccupier && (
          <RentSection
            values={state.rent}
            squareMeters={state.propertyInfo.squareMeters}
            totalAllocableCosts={
              state.operatingCosts.hausgeldAllocable +
              state.operatingCosts.propertyTaxMonthly
            }
            stateCode={state.propertyInfo.stateCode ?? initialStateCode}
            onChange={onRent}
          />
        )}
        <OperatingCostsSection
          values={state.operatingCosts}
          coldRentMonthly={coldRentMonthly}
          onChange={onOperatingCosts}
        />
        <FinancingSection
          values={state.financing}
          purchasePrice={state.propertyInfo.purchasePrice}
          totalInvestment={totalInvestmentFor(state)}
          onChange={onFinancing}
        />

        <div className="border-t pt-6">
          <Button type="submit" size="lg" className="px-5" data-primary-cta="">
            {t("evaluate:form.submit")}
          </Button>
          {showError && (
            <p
              className="mt-2 text-sm text-destructive"
              role="alert"
              data-testid="evaluation-inputs-error"
            >
              {t("evaluate:form.submitError")}
            </p>
          )}
        </div>
      </form>

      {children}
      <LegalDisclaimer variant="tax" className="mt-12" />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EvaluationInputs }
