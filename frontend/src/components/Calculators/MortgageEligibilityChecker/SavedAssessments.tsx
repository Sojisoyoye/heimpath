/**
 * Saved Assessments
 * The user's saved financing assessments, each with opt-in sharing.
 */

import { Trash2 } from "lucide-react"

import { formatEur } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { FinancingAssessmentSummary } from "@/models/calculator"
import { ShareLinkControl } from "../common/ShareLink"
import { LikelihoodBadge } from "./AssessmentResult"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  assessments: FinancingAssessmentSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved assessments list. */
function SavedAssessments(props: Readonly<IProps>) {
  const { assessments, onDelete, isDeleting } = props

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Saved Assessments</CardTitle>
        <CardDescription>
          Your previously saved financing assessments
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {assessments.map((a) => {
            const label =
              a.name || `Assessment — ${formatEur(a.maxLoanEstimate)} max loan`
            return (
              <li key={a.id} className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">{label}</p>
                      <LikelihoodBadge
                        score={a.totalScore}
                        label={a.likelihoodLabel}
                        size="sm"
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(a.createdAt).toLocaleDateString("de-DE")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(a.id)}
                    disabled={isDeleting}
                    className="ml-2 text-destructive hover:text-destructive"
                    aria-label={`Delete ${label}`}
                    title="Delete"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
                <ShareLinkControl
                  kind="financing"
                  recordId={a.id}
                  shareId={a.shareId}
                />
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedAssessments }
