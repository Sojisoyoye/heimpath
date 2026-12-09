/**
 * Saved Calculations
 * The user's saved hidden cost calculations, each with opt-in sharing.
 */

import { Trash2 } from "lucide-react"

import { GERMAN_STATES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { HiddenCostCalculationSummary } from "@/models/calculator"
import { ShareLinkControl } from "../common/ShareLink"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  calculations: HiddenCostCalculationSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved calculations list. */
function SavedCalculations(props: Readonly<IProps>) {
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
        <ul className="space-y-3">
          {calculations.map((calc) => {
            const stateName =
              GERMAN_STATES.find((s) => s.code === calc.stateCode)?.name ||
              calc.stateCode
            const label =
              calc.name || `${stateName} - ${formatEur(calc.propertyPrice)}`
            return (
              <li key={calc.id} className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{label}</p>
                    <p className="text-sm text-muted-foreground">
                      Total: {formatEur(calc.totalCostOfOwnership)}
                      {" · "}
                      {new Date(calc.createdAt).toLocaleDateString("de-DE")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(calc.id)}
                    disabled={isDeleting}
                    className="ml-2 text-destructive hover:text-destructive"
                    aria-label={`Delete ${label}`}
                    title="Delete"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
                <ShareLinkControl
                  kind="hidden-costs"
                  recordId={calc.id}
                  shareId={calc.shareId}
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

export { SavedCalculations }
