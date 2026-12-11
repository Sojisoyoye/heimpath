/**
 * State Comparison Component
 * Compares hidden costs across all 16 German states for a given property price
 */

import { ArrowUpDown, Euro, TrendingDown, TrendingUp } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  formatNumber,
  formatRate,
} from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useStateComparison } from "@/hooks/queries/useCalculatorQueries"

interface IProps {
  className?: string
  initialPrice?: number
  initialIncludeAgent?: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. State comparison table. */
function StateComparison(props: IProps) {
  const { className, initialPrice = 0, initialIncludeAgent = true } = props
  const { t } = useTranslation("calculators")

  const [priceInput, setPriceInput] = useState(
    initialPrice > 0 ? String(initialPrice) : "",
  )
  const [includeAgent, setIncludeAgent] = useState(initialIncludeAgent)

  const price = parseFloat(priceInput.replace(/[^\d]/g, "")) || 0

  const { data, isLoading } = useStateComparison(price, includeAgent)

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^\d]/g, "")
    setPriceInput(value)
  }

  const cheapest = data?.data[0]
  const mostExpensive = data?.data[data.data.length - 1]

  return (
    <div className={cn("space-y-6", className)}>
      {/* Controls */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ArrowUpDown className="h-5 w-5" />
            {t("stateComparison.title")}
          </CardTitle>
          <CardDescription>{t("stateComparison.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="comparePrice" className="mb-1.5 block text-sm">
                {t("stateComparison.priceLabel")}
              </Label>
              <div className="relative">
                <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="comparePrice"
                  type="text"
                  inputMode="numeric"
                  placeholder={t("stateComparison.pricePlaceholder")}
                  value={
                    priceInput
                      ? formatNumber(Number.parseInt(priceInput, 10))
                      : ""
                  }
                  onChange={handlePriceChange}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 sm:pb-0.5">
              <Switch
                id="includeAgent"
                checked={includeAgent}
                onCheckedChange={setIncludeAgent}
              />
              <Label htmlFor="includeAgent" className="text-sm">
                {t("stateComparison.includeAgent")}
              </Label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {price > 0 && data && (
        <>
          {/* Highlights */}
          <div className="grid gap-4 sm:grid-cols-2">
            {cheapest && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <TrendingDown className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {t("stateComparison.lowestTotal")}
                    </span>
                  </div>
                  <p className="font-semibold">{cheapest.stateName}</p>
                  <p className="text-2xl font-bold">
                    {CURRENCY_FORMATTER.format(cheapest.totalCost)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("stateComparison.transferTaxRate", {
                      rate: formatRate(cheapest.transferTaxRate),
                    })}
                  </p>
                </CardContent>
              </Card>
            )}
            {mostExpensive && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <TrendingUp className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {t("stateComparison.highestTotal")}
                    </span>
                  </div>
                  <p className="font-semibold">{mostExpensive.stateName}</p>
                  <p className="text-2xl font-bold">
                    {CURRENCY_FORMATTER.format(mostExpensive.totalCost)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("stateComparison.transferTaxRate", {
                      rate: formatRate(mostExpensive.transferTaxRate),
                    })}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Table */}
          <Card>
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-3 font-medium">
                        {t("stateComparison.columns.state")}
                      </th>
                      <th className="pb-3 font-medium text-right">
                        {t("stateComparison.columns.taxRate")}
                      </th>
                      <th className="pb-3 font-medium text-right">
                        {t("stateComparison.columns.transferTax")}
                      </th>
                      <th className="pb-3 font-medium text-right">
                        {t("stateComparison.columns.notary")}
                      </th>
                      <th className="pb-3 font-medium text-right">
                        {t("stateComparison.columns.registry")}
                      </th>
                      {includeAgent && (
                        <th className="pb-3 font-medium text-right">
                          {t("stateComparison.columns.agent")}
                        </th>
                      )}
                      <th className="pb-3 font-medium text-right">
                        {t("stateComparison.columns.total")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((item, idx) => {
                      const isCheapest = idx === 0
                      const isMostExpensive = idx === data.data.length - 1

                      return (
                        <tr
                          key={item.stateCode}
                          className={cn(
                            "border-b last:border-0",
                            (isCheapest || isMostExpensive) && "bg-muted",
                          )}
                        >
                          <td className="py-3 font-medium">
                            {item.stateName}
                            {isCheapest && (
                              <Badge variant="outline" className="ml-2">
                                {t("stateComparison.lowest")}
                              </Badge>
                            )}
                            {isMostExpensive && (
                              <Badge variant="outline" className="ml-2">
                                {t("stateComparison.highest")}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            {formatRate(item.transferTaxRate)}
                          </td>
                          <td className="py-3 text-right">
                            {CURRENCY_FORMATTER.format(item.transferTax)}
                          </td>
                          <td className="py-3 text-right">
                            {CURRENCY_FORMATTER.format(item.notaryFee)}
                          </td>
                          <td className="py-3 text-right">
                            {CURRENCY_FORMATTER.format(item.landRegistryFee)}
                          </td>
                          {includeAgent && (
                            <td className="py-3 text-right">
                              {CURRENCY_FORMATTER.format(item.agentCommission)}
                            </td>
                          )}
                          <td className="py-3 text-right font-semibold">
                            {CURRENCY_FORMATTER.format(item.totalCost)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {price > 0 && isLoading && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {t("stateComparison.loading")}
            </p>
          </CardContent>
        </Card>
      )}

      {price <= 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <ArrowUpDown className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              {t("stateComparison.emptyState")}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StateComparison }
