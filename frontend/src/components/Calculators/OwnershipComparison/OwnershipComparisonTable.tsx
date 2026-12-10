/**
 * Ownership Comparison Table
 * Year-by-year projection table for both scenarios, then the exit breakdown
 * from exit value to net exit proceeds.
 */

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
  label: string
  value: (scenario: ScenarioResult) => number
  deduction?: boolean
  total?: boolean
}[] = [
  { label: "Exit value", value: (s) => s.exitPropertyValue },
  {
    label: "Tax on the gain",
    value: (s) => s.capitalGainsTax,
    deduction: true,
  },
  {
    label: "Distribution tax",
    value: (s) => distributionTaxOf(s),
    deduction: true,
  },
  { label: "Net exit proceeds", value: (s) => s.netExitProceeds, total: true },
]

/******************************************************************************
                              Functions
******************************************************************************/

/** How the GmbH's tax on the gain was worked out, for the exit note. */
function gmbhExitNote(results: OwnershipComparisonResult): string {
  const tradeTax =
    results.extendedTradeTaxReduction === false
      ? "plus Gewerbesteuer"
      : "no Gewerbesteuer (erweiterte Grundstückskürzung)"
  const gainTax =
    results.exitStructure === "share_deal"
      ? "Share deal via a holding GmbH: 5% of the gain is taxed (§8b KStG)."
      : `Asset deal: the GmbH pays 15.825% corporate tax on the gain, ${tradeTax}.`
  return `${gainTax} Distribution tax is the 26.375% withholding tax on paying the sale proceeds and the rental profits the GmbH kept out to you, above your investment.`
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

  return (
    <div>
      <Separator className="mb-4" />
      <h4 className="font-medium text-sm text-muted-foreground mb-3">
        Detailed Breakdown
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 text-left font-medium">Year</th>
              <th className="py-2 text-right font-medium">Rental Income</th>
              <th className="py-2 text-right font-medium">Private Tax</th>
              <th className="py-2 text-right font-medium">Private Net</th>
              <th className="py-2 text-right font-medium">GmbH Tax</th>
              <th className="py-2 text-right font-medium">GmbH Net</th>
              <th className="py-2 text-right font-medium">Difference</th>
            </tr>
          </thead>
          <tbody>
            {results.private.projections.map((priv, i) => {
              const gmbh = results.gmbh.projections[i]
              const diff = gmbh.cumulativeNetIncome - priv.cumulativeNetIncome
              return (
                <tr key={priv.year} className="border-b">
                  <td className="py-2 font-medium">Year {priv.year}</td>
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
                  <td
                    className={`py-2 text-right font-medium ${
                      diff > 0 ? "text-purple-600" : "text-blue-600"
                    }`}
                  >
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
        At exit
      </h4>
      <div className="overflow-x-auto">
        <table
          className="w-full text-sm"
          data-testid="ownership-exit-breakdown"
        >
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 text-left font-medium">Exit breakdown</th>
              <th className="py-2 text-right font-medium">Private</th>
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
                    {row.label}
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
        {gmbhExitNote(results)}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparisonTable }
