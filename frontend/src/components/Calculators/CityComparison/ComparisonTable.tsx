/**
 * Comparison Table Component
 * Displays side-by-side metrics for selected areas
 */

import { Check, TrendingUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  EUR_FORMATTER_2,
  formatRate,
} from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { ComparisonMetrics } from "@/models/marketComparison"

interface IProps {
  data: ComparisonMetrics[]
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

const RENT_FORMATTER = EUR_FORMATTER_2

/******************************************************************************
                              Components
******************************************************************************/

/** Tick before the winning value in a row; colour no longer carries it. */
function BestMark(props: Readonly<{ label: string }>) {
  return (
    <Check
      role="img"
      aria-label={props.label}
      className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
    />
  )
}

/** Trends the API sends (market_data.py); others are shown as sent. */
const KNOWN_TRENDS = ["rising", "stable", "falling"] as const

type KnownTrend = (typeof KNOWN_TRENDS)[number]

function isKnownTrend(trend: string): trend is KnownTrend {
  return (KNOWN_TRENDS as readonly string[]).includes(trend)
}

/** Trend badge */
function TrendBadge(props: Readonly<{ trend: string | null }>) {
  const { t } = useTranslation("calculators")
  if (!props.trend) return null
  const isRising = props.trend === "rising"
  return (
    <Badge variant={isRising ? "default" : "secondary"}>
      {isRising && <TrendingUp className="h-3 w-3" />}
      {isKnownTrend(props.trend)
        ? t(`cityComparison.trends.${props.trend}`)
        : props.trend}
    </Badge>
  )
}

function ComparisonTable(props: Readonly<IProps>) {
  const { data } = props
  const { t } = useTranslation("calculators")
  const lowest = t("cityComparison.lowest")
  const noData = <Badge variant="outline">{t("cityComparison.noData")}</Badge>

  const bestPrice = Math.min(...data.map((d) => d.avgPricePerSqm))
  const yieldsWithData = data.filter((d) => d.grossRentalYield != null)
  const bestYield =
    yieldsWithData.length > 0
      ? Math.max(...yieldsWithData.map((d) => d.grossRentalYield!))
      : null
  const bestTax = Math.min(...data.map((d) => d.transferTaxRate))

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-3 font-medium">
                  {t("cityComparison.metric")}
                </th>
                {data.map((d) => (
                  <th key={d.key} className="pb-3 font-medium text-right">
                    {d.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Price per sqm */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.avgPrice")}
                </td>
                {data.map((d) => (
                  <td
                    key={d.key}
                    className={cn(
                      "py-3 text-right",
                      d.avgPricePerSqm === bestPrice && "font-semibold",
                    )}
                  >
                    {d.avgPricePerSqm === bestPrice && (
                      <BestMark label={lowest} />
                    )}
                    {CURRENCY_FORMATTER.format(d.avgPricePerSqm)}
                  </td>
                ))}
              </tr>

              {/* Price range */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.priceRange")}
                </td>
                {data.map((d) => (
                  <td
                    key={d.key}
                    className="py-3 text-right text-muted-foreground"
                  >
                    {CURRENCY_FORMATTER.format(d.priceRangeMin)} –{" "}
                    {CURRENCY_FORMATTER.format(d.priceRangeMax)}
                  </td>
                ))}
              </tr>

              {/* Rent per sqm */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.avgRent")}
                </td>
                {data.map((d) => (
                  <td key={d.key} className="py-3 text-right">
                    {d.avgRentPerSqm == null
                      ? noData
                      : RENT_FORMATTER.format(d.avgRentPerSqm)}
                  </td>
                ))}
              </tr>

              {/* Rent range */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.rentRange")}
                </td>
                {data.map((d) => (
                  <td
                    key={d.key}
                    className="py-3 text-right text-muted-foreground"
                  >
                    {d.rentRangeMin != null && d.rentRangeMax != null ? (
                      <>
                        {RENT_FORMATTER.format(d.rentRangeMin)} –{" "}
                        {RENT_FORMATTER.format(d.rentRangeMax)}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </tr>

              {/* Gross yield */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.grossYield")}
                </td>
                {data.map((d) => (
                  <td
                    key={d.key}
                    className={cn(
                      "py-3 text-right",
                      bestYield != null &&
                        d.grossRentalYield === bestYield &&
                        "font-semibold",
                    )}
                  >
                    {d.grossRentalYield == null ? (
                      noData
                    ) : (
                      <>
                        {d.grossRentalYield === bestYield && (
                          <BestMark label={t("cityComparison.highest")} />
                        )}
                        {formatRate(d.grossRentalYield)}
                      </>
                    )}
                  </td>
                ))}
              </tr>

              {/* Transfer tax */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.transferTax")}
                </td>
                {data.map((d) => (
                  <td
                    key={d.key}
                    className={cn(
                      "py-3 text-right",
                      d.transferTaxRate === bestTax && "font-semibold",
                    )}
                  >
                    {d.transferTaxRate === bestTax && (
                      <BestMark label={lowest} />
                    )}
                    {formatRate(d.transferTaxRate)}
                  </td>
                ))}
              </tr>

              {/* Agent fee */}
              <tr className="border-b">
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.agentFee")}
                </td>
                {data.map((d) => (
                  <td key={d.key} className="py-3 text-right">
                    {d.agentFeePercent == null
                      ? "—"
                      : formatRate(d.agentFeePercent)}
                  </td>
                ))}
              </tr>

              {/* Trend */}
              <tr>
                <td className="py-3 font-medium">
                  {t("cityComparison.rows.trend")}
                </td>
                {data.map((d) => (
                  <td key={d.key} className="py-3 text-right">
                    <TrendBadge trend={d.trend} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          {t("cityComparison.legend")}
        </p>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ComparisonTable }
