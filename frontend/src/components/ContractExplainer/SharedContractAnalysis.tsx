/**
 * Shared Contract Analysis
 * Public read-only view of a shared Kaufvertrag analysis — no auth required.
 * Shows only what the share preview returns: the summary, the overall risk
 * and the first clauses. No owner data, purchase price or notary checklist.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { FEATURES } from "@/common/constants/features"
import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  type ISharedResultMessageCopy,
  SharedResultCta,
  type SharedResultMessageStatus,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import { Button } from "@/components/ui/button"
import { useSharedContractAnalysis } from "@/hooks/queries/useContractQueries"
import type { ContractSharedPreview } from "@/models/contract"
import { AnalysisSummaryCard, OverallRiskBadge } from "./AnalysisSummary"
import { ClauseCard } from "./ClauseCard"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  shareId: string
}

interface IViewProps {
  analysis: ContractSharedPreview
}

/******************************************************************************
                              Constants
******************************************************************************/

const SIGNUP_PATH = "/signup"

/******************************************************************************
                              Functions
******************************************************************************/

/** Message copy for the not-found, unavailable and error states. */
function useMessageCopy(): Record<
  SharedResultMessageStatus,
  ISharedResultMessageCopy
> {
  const { t } = useTranslation("contract")
  return {
    "not-found": {
      heading: t("shared.notFoundHeading"),
      message: t("shared.notFoundMessage"),
    },
    unavailable: {
      heading: t("shared.unavailableHeading"),
      message: t("shared.unavailableMessage"),
    },
    error: {
      heading: t("shared.errorHeading"),
      message: t("shared.errorMessage"),
    },
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Call to action: try HeimPath (the explainer needs an account). */
function TryHeimPathCta() {
  const { t } = useTranslation("contract")
  return (
    <SharedResultCta
      heading={t("shared.ctaHeading")}
      description={t("shared.ctaDescription")}
      action={
        <Button asChild size="lg">
          <Link to={SIGNUP_PATH}>
            {t("shared.ctaLabel")}
            <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      }
    />
  )
}

/** Overall risk, analysis language, summary and the preview clauses. */
function SharedContractAnalysisView(props: Readonly<IViewProps>) {
  const { analysis } = props
  const { t } = useTranslation("contract")
  const language = analysis.language ?? "en"
  const clauses = analysis.analyzedClauses

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {analysis.overallRiskAssessment && (
          <OverallRiskBadge risk={analysis.overallRiskAssessment} />
        )}
        <span
          className="text-xs text-muted-foreground"
          data-testid="shared-contract-language"
        >
          {t(`shared.writtenIn.${language}`)}
        </span>
      </div>

      {analysis.summary && <AnalysisSummaryCard summary={analysis.summary} />}

      {clauses.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {t("results.clauses")}
          </h2>
          <div className="space-y-3">
            {clauses.map((clause, i) => (
              <ClauseCard
                key={`${clause.sectionName}-${clause.originalText.slice(0, 48)}`}
                clause={clause}
                index={i}
                language={language}
              />
            ))}
          </div>
          {analysis.isTruncated && (
            <p className="mt-3 text-sm text-muted-foreground">
              {t("shared.previewNote", {
                shown: clauses.length,
                count: analysis.clauseCount,
              })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** Shown while the contract explainer is switched off. Makes no API call. */
function SharedContractAnalysisUnavailable() {
  const { t } = useTranslation("contract")
  const messages = useMessageCopy()
  return (
    <SharedResultPage
      status="unavailable"
      title={t("shared.title")}
      kindLabel={t("shared.kind")}
      disclaimerVariant="legal"
      messages={messages}
      cta={<SharedResultCta />}
    />
  )
}

/** Loads the shared analysis and renders its state. */
function SharedContractAnalysisContent(props: Readonly<IProps>) {
  const { shareId } = props
  const { t } = useTranslation("contract")
  const { t: tDisclaimer } = useTranslation("disclaimer")
  const messages = useMessageCopy()
  const isValidId = isValidShareId(shareId)
  const query = useSharedContractAnalysis(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={t("shared.title")}
      kindLabel={t("shared.kind")}
      createdAt={data?.createdAt}
      disclaimerVariant="legal"
      disclaimerNote={tDisclaimer("aiOutput")}
      messages={messages}
      onRetry={() => query.refetch()}
      cta={<TryHeimPathCta />}
    >
      {data && <SharedContractAnalysisView analysis={data} />}
    </SharedResultPage>
  )
}

/** Default component. Shared contract analysis page. */
function SharedContractAnalysis(props: Readonly<IProps>) {
  const { shareId } = props
  if (!FEATURES.contractExplainer) return <SharedContractAnalysisUnavailable />
  return <SharedContractAnalysisContent shareId={shareId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedContractAnalysis }
