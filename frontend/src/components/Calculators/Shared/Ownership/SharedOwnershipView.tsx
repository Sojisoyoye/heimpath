/**
 * Shared Ownership View
 * Relative result of a shared ownership comparison: which structure comes
 * out ahead, by how many percent and, when the GmbH wins, the year its rental
 * cash flow breaks even (before exit tax). No euro amounts or assumptions are
 * part of the public view.
 */

import { Building2, Scale, User } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card, CardContent } from "@/components/ui/card"
import { getNumberLocale } from "@/i18n/locales"
import type { OwnershipComparisonPublic } from "@/models/ownershipComparison"
import { recommendationText } from "../../OwnershipComparison/recommendation"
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
  const { t } = useTranslation("ownership")
  const Icon =
    structure === "gmbh" ? Building2 : structure === "private" ? User : Scale

  return (
    <>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm font-medium">
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{recommendationText(t, comparison.recommendation)}</span>
          </div>
        </CardContent>
      </Card>
      <SharedFieldGrid
        title={t("shared.result")}
        fields={[
          {
            label: t("shared.aheadAtExit"),
            value: t(`shared.structures.${structure}`),
          },
          {
            label: t("shared.advantage"),
            value:
              comparison.advantagePercent === null
                ? t("shared.notMeaningful")
                : formatPercentValue(comparison.advantagePercent),
          },
          // Rental cash flow only, before exit tax: shown when the GmbH wins.
          ...(structure === "gmbh"
            ? [
                {
                  label: t("shared.breakEven"),
                  value: comparison.breakevenYear
                    ? t("shared.breakEvenYear", {
                        year: comparison.breakevenYear,
                      })
                    : t("shared.noBreakEven"),
                },
              ]
            : []),
        ]}
      />
      <p className="text-xs text-muted-foreground">{t("shared.privacyNote")}</p>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipView }
