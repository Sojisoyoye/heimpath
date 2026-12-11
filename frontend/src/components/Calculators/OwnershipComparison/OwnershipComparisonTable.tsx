/**
 * Ownership Comparison Table
 * Year-by-year projection table for both scenarios, then the exit breakdown
 * from exit value to net exit proceeds.
 */

import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { Separator } from "@/components/ui/separator"
import type {
  OwnershipComparisonResult,
  ScenarioResult,
} from "@/models/ownershipComparison"
import { distributionTaxOf } from "./exitTaxes"

interface IProps {
  results: OwnershipComparisonResult
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

/** Rows of the exit breakdown; deductions are shown with a minus sign. */
const EXIT_ROWS: {
  label: "exitValue" | "gainTax" | "distributionTax" | "netExit"
  value: (scenario: ScenarioResult) => number
  deduction?: boolean
  total?: boolean
}[] = [
  { label: "exitValue", value: (s) => s.exitPropertyValue },
  {
    label: "gainTax",
    value: (s) => s.capitalGainsTax,
    deduction: true,
  },
  {
    label: "distributionTax",
    value: (s) => distributionTaxOf(s),
    deduction: true,
  },
  { label: "netExit", value: (s) => s.netExitProceeds, total: true },
]

/******************************************************************************
                              Functions
******************************************************************************/

/** How the GmbH's tax on the gain was worked out, for the exit note. */
function gmbhExitNote(
  t: TFunction<"ownership">,
  results: OwnershipComparisonResult,
): string {
  const tradeTax =
    results.extendedTradeTaxReduction === false
      ? t("table.exitNote.withTradeTax")
      : t("table.exitNote.noTradeTax")
  const gainTax =
    results.exitStructure === "share_deal"
      ? t("table.exitNote.shareDeal")
      : t("table.exitNote.assetDeal", { tradeTax })
  return t("table.exitNote.full", { gainTax })
}

/** A deduction as "−€1,234"; zero stays "€0". */
function formatDeduction(amount: number): string {
  return amount > 0 ? `−${CURRENCY.format(amount)}` : CURRENCY.format(0)
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipComparisonTable(props: Readonly<IProps>) {
  const { results } = props
  const { t } = useTranslation("ownership")

  return (
    <div>
      <Separator className="mb-4" />
      <h4 className="font-medium text-sm text-muted-foreground mb-3">
        {t("table.title")}
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 text-left font-medium">{t("table.year")}</th>
              <th className="py-2 text-right font-medium">
                {t("table.rentalIncome")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("table.privateTax")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("table.privateNet")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("table.gmbhTax")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("table.gmbhNet")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("table.difference")}
              </th>
            </tr>
          </thead>
          <tbody>
            {results.private.projections.map((priv, i) => {
              const gmbh = results.gmbh.projections[i]
              const diff = gmbh.cumulativeNetIncome - priv.cumulativeNetIncome
              return (
                <tr key={priv.year} className="border-b">
                  <td className="py-2 font-medium">
                    {t("table.yearN", { year: priv.year })}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(priv.rentalIncome)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(priv.tax)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(priv.cumulativeNetIncome)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(gmbh.tax)}
                  </td>
                  <td className="py-2 text-right">
                    {CURRENCY.format(gmbh.cumulativeNetIncome)}
                  </td>
                  <td className="py-2 text-right font-medium">
                    {diff > 0 ? "+" : ""}
                    {CURRENCY.format(diff)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h4 className="mt-6 mb-3 font-medium text-sm text-muted-foreground">
        {t("table.atExit")}
      </h4>
      <div className="overflow-x-auto">
        <table
          className="w-full text-sm"
          data-testid="ownership-exit-breakdown"
        >
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 text-left font-medium">
                {t("table.exitBreakdown")}
              </th>
              <th className="py-2 text-right font-medium">
                {t("labels.private")}
              </th>
              <th className="py-2 text-right font-medium">GmbH</th>
            </tr>
          </thead>
          <tbody>
            {EXIT_ROWS.map((row) => {
              const format = row.deduction
                ? formatDeduction
                : (n: number) => CURRENCY.format(n)
              return (
                <tr
                  key={row.label}
                  className={row.total ? "font-semibold" : "border-b"}
                >
                  <th scope="row" className="py-2 text-left font-medium">
                    {t(`table.exitRows.${row.label}`)}
                  </th>
                  <td className="py-2 text-right">
                    {format(row.value(results.private))}
                  </td>
                  <td className="py-2 text-right">
                    {format(row.value(results.gmbh))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {gmbhExitNote(t, results)}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparisonTable }
