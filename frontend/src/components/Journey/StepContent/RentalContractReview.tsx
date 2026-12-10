/**
 * Rental Contract Review Step Content
 * Mietvertrag upload, translation, red flag analysis, and clause guidance
 */

import { Link } from "@tanstack/react-router"
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Loader2,
  Scale,
  ShieldCheck,
  Zap,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useStepDocuments } from "@/hooks/queries"
import type { JourneyStep } from "@/models/journey"
import { GuidanceCard } from "./GuidanceCard"
import { StepDocumentReview } from "./StepDocumentReview"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalContractReview(props: Readonly<IProps>) {
  const { step } = props
  const { t } = useTranslation("stepTools")
  const { data: documents = [] } = useStepDocuments(step.id)

  // Most recently uploaded completed document (sort descending by createdAt)
  const completedDoc = documents
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .find((d) => d.status === "completed")

  // True only while actively processing — failed docs must not show a spinner
  const isProcessing = documents.some(
    (d) => d.status === "uploaded" || d.status === "processing",
  )

  return (
    <div className="space-y-4">
      {/* Mietvertrag upload */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 shrink-0 text-primary" />
            {t("rentalContract.uploadTitle")}
          </CardTitle>
          <CardDescription>
            {t("rentalContract.uploadDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <StepDocumentReview stepId={step.id} />

          {/* Action buttons — always visible; Translate enabled once a doc completes */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {completedDoc ? (
              <Button size="sm" asChild>
                <Link
                  to="/documents/$documentId"
                  params={{ documentId: completedDoc.id }}
                >
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  {t("rentalContract.translate")}
                </Link>
              </Button>
            ) : (
              <Button size="sm" disabled>
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    {t("rentalContract.processing")}
                  </>
                ) : (
                  <>
                    <FileText className="mr-1.5 h-3.5 w-3.5" />
                    {t("rentalContract.translate")}
                  </>
                )}
              </Button>
            )}

            <Button size="sm" variant="outline" asChild>
              <Link to="/contract-explainer">
                <Zap className="mr-1.5 h-3.5 w-3.5" />
                {t("rentalContract.openExplainer")}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Static red flag insights */}
      <GuidanceCard
        title={t("rentalContract.redFlagsTitle")}
        description={t("rentalContract.redFlagsDescription")}
        items={[
          {
            icon: AlertTriangle,
            label: t("rentalContract.labels.cosmetic"),
            detail: t("rentalContract.redFlags.cosmetic"),
          },
          {
            icon: Scale,
            label: t("rentalContract.labels.stepped"),
            detail: t("rentalContract.redFlags.stepped"),
          },
          {
            icon: ShieldCheck,
            label: t("rentalContract.labels.unusualNotice"),
            detail: t("rentalContract.redFlags.notice"),
          },
          {
            icon: FileText,
            label: t("rentalContract.labels.utility"),
            detail: t("rentalContract.redFlags.utility"),
          },
        ]}
      />

      {/* Key clauses guidance */}
      <GuidanceCard
        title={t("rentalContract.clausesTitle")}
        description={t("rentalContract.clausesDescription")}
        items={[
          {
            icon: FileText,
            label: t("rentalContract.labels.rent"),
            detail: t("rentalContract.clauses.rent"),
          },
          {
            icon: AlertTriangle,
            label: t("rentalContract.labels.cosmetic"),
            detail: t("rentalContract.clauses.cosmetic"),
          },
          {
            icon: Scale,
            label: t("rentalContract.labels.escalation"),
            detail: t("rentalContract.clauses.escalation"),
          },
          {
            icon: ShieldCheck,
            label: t("rentalContract.labels.notice"),
            detail: t("rentalContract.clauses.notice"),
          },
        ]}
        tip={t("rentalContract.tip")}
        ctaLabel={t("rentalContract.findLawyer")}
        ctaHref="/professionals"
        ctaSearch={{ type: "lawyer" }}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalContractReview }
