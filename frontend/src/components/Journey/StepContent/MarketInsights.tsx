/**
 * Market Insights Component
 * Shows market data for the "Understand the German Property Market" step
 */

import type { TFunction } from "i18next"
import {
  AlertCircle,
  BarChart3,
  Euro,
  Info,
  Loader2,
  MapPin,
  Minus,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  GERMAN_STATES,
  MARKET_DATA_BY_STATE,
  PROPERTY_FEATURES,
  PROPERTY_TYPE_MULTIPLIERS,
  PROPERTY_TYPES,
} from "@/common/constants"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  formatNumber,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import type { MarketInsightsData, PropertyGoals } from "@/models/journey"

interface IProps {
  propertyLocation?: string
  propertyType?: string
  budgetEuros?: number
  propertyGoals?: PropertyGoals
  marketInsights?: MarketInsightsData
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

const TREND_ICONS = {
  rising: TrendingUp,
  stable: Minus,
  falling: TrendingDown,
}

const FLOOR_BADGES = ["ground", "middle", "top", "any"] as const

/******************************************************************************
                              Functions
******************************************************************************/

/** "balcony" -> "Balcony", "modern_kitchen" -> "Modern Kitchen". */
function titleCase(value: string): string {
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

/** Sublabel for the average price card, e.g. "For apartments". */
function forTypeLabel(t: TFunction<"stepTools">, propertyType: string): string {
  const known = PROPERTY_TYPES.find((type) => type.value === propertyType)
  return known ? t(`market.forType.${known.value}`) : t("market.forType.other")
}

/** Badge for a must-have feature; unknown values fall back to title case. */
function featureBadgeLabel(t: TFunction<"stepTools">, feature: string): string {
  const known = PROPERTY_FEATURES.find((f) => f.value === feature)
  return known ? t(`market.featureBadge.${known.value}`) : titleCase(feature)
}

/** Badge for the preferred floor; unknown values fall back to "X Floor". */
function floorBadgeLabel(t: TFunction<"stepTools">, floor: string): string {
  const known = FLOOR_BADGES.find((f) => f === floor)
  return known ? t(`market.floorBadge.${known}`) : `${titleCase(floor)} Floor`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Stat card for displaying key metrics. */
function StatCard(
  props: Readonly<{
    label: string
    value: string
    sublabel?: string
    icon: React.ComponentType<{ className?: string }>
    highlight?: boolean
  }>,
) {
  const { label, value, sublabel, icon: Icon, highlight } = props

  return (
    <div
      className={cn(
        "rounded-lg border p-4",
        highlight && "border-foreground/30",
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-xl font-bold">{value}</p>
          {sublabel && (
            <p className="text-xs text-muted-foreground">{sublabel}</p>
          )}
        </div>
        <Icon className="h-5 w-5 text-primary" />
      </div>
    </div>
  )
}

/** Skeleton stat card shown while insights are generating. */
function StatCardSkeleton() {
  return (
    <div className="rounded-lg border p-4 space-y-2">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-7 w-1/2" />
      <Skeleton className="h-3 w-3/4" />
    </div>
  )
}

/** Loading state shown while market insights are being generated. */
function GeneratingInsights(props: Readonly<{ className?: string }>) {
  const { t } = useTranslation("stepTools")
  return (
    <Card className={cn("overflow-hidden", props.className)}>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4 text-primary" />
          {t("market.title")}
          <Loader2 className="ml-auto h-4 w-4 animate-spin text-muted-foreground" />
        </CardTitle>
        <CardDescription>{t("market.generating")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <Skeleton className="h-6 w-6 rounded" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      </CardContent>
    </Card>
  )
}

/** No goals warning. */
function NoGoalsWarning() {
  const { t } = useTranslation("stepTools")
  return (
    <div className="flex items-center gap-3">
      <AlertCircle className="h-5 w-5 text-primary" />
      <div>
        <p className="font-medium">{t("market.noGoalsTitle")}</p>
        <p className="text-sm text-muted-foreground">
          {t("market.noGoalsBody")}
        </p>
      </div>
    </div>
  )
}

/** Default component. Market insights for Step 2. */
function MarketInsights(props: Readonly<IProps>) {
  const {
    propertyLocation,
    propertyType,
    budgetEuros,
    propertyGoals,
    marketInsights,
    className,
  } = props
  const { t } = useTranslation("stepTools")

  // Show loading skeleton when Step 1 is done but insights haven't arrived yet
  const isGenerating = propertyGoals?.is_completed && !marketInsights
  if (isGenerating) {
    return <GeneratingInsights className={className} />
  }

  // Get state info
  const stateInfo = GERMAN_STATES.find((s) => s.code === propertyLocation)
  const marketData = propertyLocation
    ? MARKET_DATA_BY_STATE[propertyLocation]
    : null

  // Use property goals preferred type if available, otherwise fall back to journey property type
  const effectivePropertyType =
    propertyGoals?.preferred_property_type || propertyType || "apartment"

  // Use backend-computed prices when available, fall back to local computation
  const adjustedAvgPrice =
    marketInsights?.adjusted_avg_price_per_sqm ??
    (marketData
      ? Math.round(
          marketData.avgPricePerSqm *
            (PROPERTY_TYPE_MULTIPLIERS[effectivePropertyType] || 1),
        )
      : 0)
  const adjustedMinPrice =
    marketInsights?.adjusted_min_price_per_sqm ??
    (marketData
      ? Math.round(
          marketData.priceRange.min *
            (PROPERTY_TYPE_MULTIPLIERS[effectivePropertyType] || 1),
        )
      : 0)
  const adjustedMaxPrice =
    marketInsights?.adjusted_max_price_per_sqm ??
    (marketData
      ? Math.round(
          marketData.priceRange.max *
            (PROPERTY_TYPE_MULTIPLIERS[effectivePropertyType] || 1),
        )
      : 0)

  // Calculate estimated size based on budget (prefer backend value)
  const estimatedSqm =
    marketInsights?.estimated_size_sqm ??
    (budgetEuros && adjustedAvgPrice > 0
      ? Math.round(budgetEuros / adjustedAvgPrice)
      : 0)

  // Check if property goals are set
  const hasGoals = propertyGoals?.is_completed

  if (!stateInfo || !marketData) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" />
            {t("market.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{t("market.selectLocation")}</p>
        </CardContent>
      </Card>
    )
  }

  const TrendIcon = TREND_ICONS[marketData.trend]

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4 text-primary" />
          {t("market.titleWithState", { state: stateInfo.name })}
          {marketInsights?.preferred_area && (
            <span className="font-normal">
              {" "}
              &mdash; {marketInsights.preferred_area}
            </span>
          )}
        </CardTitle>
        <CardDescription>
          {hasGoals
            ? t("market.basedOnGoals")
            : t("market.basedOnGoalsIncomplete")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {!hasGoals && <NoGoalsWarning />}

        {/* Market Trend */}
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="flex items-center gap-3">
            <TrendIcon className="h-5 w-5 text-primary" />
            <div>
              <p className="font-medium">
                {t(`market.trend.${marketData.trend}`)}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("market.trendIn", { state: stateInfo.name })}
              </p>
            </div>
          </div>
          <Badge variant="outline">
            {t(`market.trendBadge.${marketData.trend}`)}
          </Badge>
        </div>

        {/* Key Stats Grid */}
        {(() => {
          const agentFee =
            marketInsights?.agent_fee_percent ?? marketData.agentFeePercent
          const transferTax =
            marketInsights?.transfer_tax_rate ?? stateInfo.transferTaxRate
          return (
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label={t("market.avgPrice")}
                value={CURRENCY_FORMATTER.format(adjustedAvgPrice)}
                sublabel={forTypeLabel(t, effectivePropertyType)}
                icon={Euro}
                highlight
              />
              <StatCard
                label={t("market.priceRange")}
                value={t("market.range", {
                  min: CURRENCY_FORMATTER.format(adjustedMinPrice),
                  max: CURRENCY_FORMATTER.format(adjustedMaxPrice),
                })}
                sublabel={t("market.perSqm")}
                icon={BarChart3}
              />
              <StatCard
                label={t("market.agentFee")}
                value={formatRate(agentFee)}
                sublabel={t("market.agentFeeSub")}
                icon={Users}
              />
              <StatCard
                label={t("market.transferTax")}
                value={formatRate(transferTax)}
                sublabel={t("market.transferTaxSub")}
                icon={Euro}
              />
            </div>
          )
        })()}

        {/* Budget Analysis */}
        {budgetEuros && budgetEuros > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <h4 className="font-medium flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                {t("market.budgetTitle")}
              </h4>
              <div className="space-y-2">
                {(() => {
                  const agentFee =
                    marketInsights?.agent_fee_percent ??
                    marketData.agentFeePercent
                  const transferTax =
                    marketInsights?.transfer_tax_rate ??
                    stateInfo.transferTaxRate
                  const additionalCostPct = agentFee + transferTax + 2
                  return (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          {t("market.yourBudget")}
                        </span>
                        <span className="font-medium">
                          {CURRENCY_FORMATTER.format(budgetEuros)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          {t("market.estimatedSize")}
                        </span>
                        <span className="font-medium">
                          {t("market.sizeValue", {
                            size: formatNumber(estimatedSqm),
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          {t("market.additionalCosts", {
                            percent: PERCENT_FORMATTER.format(
                              additionalCostPct / 100,
                            ),
                          })}
                        </span>
                        <span className="font-medium">
                          {CURRENCY_FORMATTER.format(
                            (budgetEuros * additionalCostPct) / 100,
                          )}
                        </span>
                      </div>
                    </>
                  )
                })()}
              </div>
            </div>
          </>
        )}

        {/* Property Goals Summary */}
        {hasGoals && propertyGoals && (
          <>
            <Separator />
            <div className="space-y-3">
              <h4 className="font-medium">{t("market.requirements")}</h4>
              <div className="flex flex-wrap gap-2">
                {propertyGoals.min_rooms && (
                  <Badge variant="secondary">
                    {t("market.roomsBadge", {
                      count: propertyGoals.min_rooms,
                    })}
                  </Badge>
                )}
                {propertyGoals.min_bathrooms && (
                  <Badge variant="secondary">
                    {t("market.bathroomsBadge", {
                      count: propertyGoals.min_bathrooms,
                    })}
                  </Badge>
                )}
                {propertyGoals.preferred_floor && (
                  <Badge variant="secondary">
                    {floorBadgeLabel(t, propertyGoals.preferred_floor)}
                  </Badge>
                )}
                {propertyGoals.has_elevator_required && (
                  <Badge variant="secondary">
                    {t("market.elevatorRequired")}
                  </Badge>
                )}
                {propertyGoals.features?.map((feature) => (
                  <Badge key={feature} variant="outline">
                    {featureBadgeLabel(t, feature)}
                  </Badge>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Hotspots */}
        <Separator />
        <div className="space-y-3">
          <h4 className="font-medium flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            {t("market.popularAreas", { state: stateInfo.name })}
          </h4>
          <div className="flex flex-wrap gap-2">
            {marketData.hotspots.map((hotspot) => {
              const isSelected =
                marketInsights?.preferred_area?.toLowerCase() ===
                hotspot.toLowerCase()
              return (
                <Badge
                  key={hotspot}
                  variant={isSelected ? "default" : "outline"}
                >
                  {hotspot}
                </Badge>
              )
            })}
          </div>
        </div>

        {/* Tips */}
        {(() => {
          const effectiveTrend = marketInsights?.trend ?? marketData.trend
          return (
            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">
                {t("market.tipsTitle", { state: stateInfo.name })}
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• {t("market.tips.agentSplit")}</li>
                <li>• {t("market.tips.budgetExtra")}</li>
                {effectiveTrend === "rising" && (
                  <li>• {t("market.tips.rising")}</li>
                )}
                {effectiveTrend === "stable" && (
                  <li>• {t("market.tips.stable")}</li>
                )}
              </ul>
            </div>
          )
        })()}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MarketInsights }
