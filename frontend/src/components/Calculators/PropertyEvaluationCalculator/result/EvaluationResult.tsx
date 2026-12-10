/**
 * Evaluation Result
 * Step 2 of the evaluate flow, answer first (in-app UX redesign §4.6, mockup
 * evaluation-result.html): verdict, actions, four numbers, things to ask,
 * the monthly breakdown, the multi-year disclosure, the exposé email and the
 * disclaimer. Without the pass the pass-only parts become one unlock section.
 */

import { useTranslation } from "react-i18next"

import { formatMoney, wholeEuros } from "@/common/utils"
import { formatNumber } from "@/common/utils/formatters"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Skeleton } from "@/components/ui/skeleton"
import type { EvaluationResults, PropertyEvaluationState } from "../types"
import { CalculationError } from "./CalculationError"
import { ExposeRow } from "./ExposeRow"
import { KeyNumbers } from "./KeyNumbers"
import { buildLedger } from "./ledger"
import { MonthlyLedger } from "./MonthlyLedger"
import { MultiYearDisclosure } from "./MultiYearDisclosure"
import {
  canSaveNow,
  type ISaveState,
  ResultActions,
  saveLabel,
  scrollToUnlock,
} from "./ResultActions"
import { ResultHeader } from "./ResultHeader"
import { StickyResultBar } from "./StickyResultBar"
import { ThingsToAsk } from "./ThingsToAsk"
import type { EvaluateT } from "./translate"
import { UnlockReport } from "./UnlockReport"
import { buildVerdict, formatMonthlyShort } from "./verdict"

interface IProps {
  results: EvaluationResults | null
  /** The calculation failed: show a way to retry instead of the skeleton. */
  error?: Error | null
  onRetry: () => void
  /** Receives the verdict heading (focused after a step change). */
  headingRef?: (element: HTMLHeadingElement | null) => void
  inputs: PropertyEvaluationState
  isOwnerOccupier: boolean
  fullReport: boolean
  savedName?: string | null
  headingLevel?: 1 | 2
  save: ISaveState
  onSave: () => void
  onEdit: () => void
  onDownloadPdf: () => void
  onShare: () => void
  share: { recordId: string; shareId: string | null } | null
  listing: { url: string; agentName: string; key: number }
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "Leipzig-Gohlis · 62 m² · €189,000 · to rent out" */
function metaLine(
  inputs: PropertyEvaluationState,
  isOwnerOccupier: boolean,
  t: EvaluateT,
) {
  const { address, squareMeters, purchasePrice } = inputs.propertyInfo
  return [
    address.trim(),
    squareMeters > 0 &&
      t("result.squareMeters", { value: formatNumber(squareMeters) }),
    purchasePrice > 0 && formatMoney(purchasePrice),
    isOwnerOccupier ? t("result.toLiveIn") : t("result.toRentOut"),
  ]
    .filter(Boolean)
    .join(" · ")
}

/******************************************************************************
                              Components
******************************************************************************/

/** Placeholder in the shape of the result while the first answer loads. */
function ResultSkeleton() {
  const { t } = useTranslation("evaluate")
  return (
    <output aria-label={t("result.calculating")} className="block space-y-4">
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-12 w-full max-w-lg" />
      <Skeleton className="h-5 w-full max-w-md" />
      <Skeleton className="mt-10 h-24 w-full" />
    </output>
  )
}

/** Default component. The result step. */
function EvaluationResult(props: IProps) {
  const {
    results,
    error,
    onRetry,
    headingRef,
    inputs,
    isOwnerOccupier,
    fullReport,
    savedName,
    headingLevel = 1,
    save,
    onSave,
    onEdit,
    onDownloadPdf,
    onShare,
    share,
    listing,
  } = props
  const { t } = useTranslation("evaluate")

  if (!results) {
    return error ? (
      <CalculationError
        headingLevel={headingLevel}
        headingRef={headingRef}
        onRetry={onRetry}
        onEdit={onEdit}
      />
    ) : (
      <ResultSkeleton />
    )
  }

  // One set of monthly figures for the verdict, the key numbers, the bar and
  // the breakdown, so they always agree.
  const ledger = buildLedger(
    results,
    inputs.financing.interestRatePercent,
    isOwnerOccupier,
    t,
  )
  const verdict = buildVerdict(
    {
      purpose: isOwnerOccupier ? "live_in" : "rent_out",
      monthlyAfterTax: ledger.total,
      monthlyBeforeTax: ledger.beforeTax,
      monthlyOwnerCost: ledger.ownerCost,
      monthlyRepayment: ledger.repayment,
    },
    t,
  )
  const headline = ledger.total
  const hiddenFlags = fullReport ? 0 : (results.hiddenRedFlags ?? 0)
  const breakdownTitle =
    wholeEuros(headline) === 0
      ? t("result.breakdownTitleZero")
      : t("result.breakdownTitle", { amount: formatMoney(Math.abs(headline)) })
  const saveWorks = canSaveNow(save)
  const hasMultiYear =
    fullReport && !isOwnerOccupier && results.annualRows.length > 0

  return (
    <div
      className="mx-auto max-w-[760px]"
      id="evaluation-results"
      data-testid="evaluation-result"
      data-report={fullReport ? "full" : "free"}
    >
      <ResultHeader
        verdict={verdict}
        meta={metaLine(inputs, isOwnerOccupier, t)}
        savedName={savedName}
        headingLevel={headingLevel}
        headingRef={headingRef}
      />
      <ResultActions
        fullReport={fullReport}
        save={save}
        onSave={onSave}
        onEdit={onEdit}
        onDownloadPdf={onDownloadPdf}
        onShare={onShare}
        share={share}
      />
      <KeyNumbers
        results={results}
        inputs={inputs}
        isOwnerOccupier={isOwnerOccupier}
        ledger={ledger}
      />
      <ThingsToAsk flags={results.redFlags ?? []} hiddenCount={hiddenFlags} />

      {fullReport ? (
        <>
          <MonthlyLedger ledger={ledger} title={breakdownTitle} />
          {hasMultiYear && (
            <MultiYearDisclosure results={results} inputs={inputs} />
          )}
          <ExposeRow
            key={listing.key}
            address={inputs.propertyInfo.address}
            defaultListing={listing.url}
            defaultAgentName={listing.agentName}
          />
        </>
      ) : (
        <UnlockReport
          hiddenFlags={hiddenFlags}
          breakdownTitle={breakdownTitle}
          years={inputs.rent.analysisYears}
          isOwnerOccupier={isOwnerOccupier}
        />
      )}

      <LegalDisclaimer variant="tax" className="mt-12" />

      <StickyResultBar
        value={formatMonthlyShort(headline, t)}
        caption={
          isOwnerOccupier
            ? t("result.captionOwner")
            : t("result.captionInvestor")
        }
        isLoss={!isOwnerOccupier && wholeEuros(headline) < 0}
        saveLabel={saveLabel(save, t)}
        onSave={saveWorks ? onSave : scrollToUnlock}
        saveDisabled={save.isPending || save.isSaved}
        isPrimary={fullReport && !save.isSaved}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EvaluationResult }
