/**
 * Shared Ownership View
 * Relative result of a shared ownership comparison: which structure comes
 * out ahead, by how many percent and, when the GmbH wins, the year its rental
 * cash flow breaks even (before exit tax). No euro amounts or assumptions are
 * part of the public view.
 */

import { Building2, Scale, User } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { getNumberLocale } from "@/i18n/locales"
import type { OwnershipComparisonPublic } from "@/models/ownershipComparison"
import { SharedFieldGrid } from "../SharedFieldGrid"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  comparison: OwnershipComparisonPublic
}

/******************************************************************************
                              Constants
******************************************************************************/

const STRUCTURE_LABELS: Record<
  OwnershipComparisonPublic["recommendedStructure"],
  string
> = {
  gmbh: "GmbH",
  private: "Private ownership",
  similar: "Both similar",
}

/** "12.5%" / "12,5 %": a percentage in the site language, one decimal. */
function formatPercentValue(value: number): string {
  return new Intl.NumberFormat(getNumberLocale(), {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only relative comparison summary. */
function SharedOwnershipView(props: Readonly<IProps>) {
  const { comparison } = props
  const structure = comparison.recommendedStructure
  const Icon =
    structure === "gmbh" ? Building2 : structure === "private" ? User : Scale

  return (
    <>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm font-medium">
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{comparison.recommendation}</span>
          </div>
        </CardContent>
      </Card>
      <SharedFieldGrid
        title="Result"
        fields={[
          { label: "Ahead at exit", value: STRUCTURE_LABELS[structure] },
          {
            label: "Advantage in total wealth",
            value:
              comparison.advantagePercent === null
                ? "Not meaningful"
                : formatPercentValue(comparison.advantagePercent),
          },
          // Rental cash flow only, before exit tax: shown when the GmbH wins.
          ...(structure === "gmbh"
            ? [
                {
                  label: "GmbH cash flow breaks even (before exit tax)",
                  value: comparison.breakevenYear
                    ? `Year ${comparison.breakevenYear}`
                    : "Not within the holding period",
                },
              ]
            : []),
        ]}
      />
      <p className="text-xs text-muted-foreground">
        Shared comparisons show relative results only. Euro amounts and
        assumptions stay private.
      </p>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipView }
