/**
 * Anlage V Tax Summary Tab Component
 * Annual rental income tax summary — Anlage V (§ 21 EStG)
 */

import type { TFunction } from "i18next"
import { AlertTriangle, Info, Printer } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { formatEur, formatMoney } from "@/common/utils"
import { formatDate, formatNumber, formatRate } from "@/common/utils/formatters"
import { Logo } from "@/components/Common/Logo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { usePortfolioTaxSummary } from "@/hooks/queries/usePortfolioQueries"

interface IProps {
  propertyId: string
  /** Full address string shown in the PDF print header. */
  propertyAddress?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

// Evaluated at module load time; acceptable because the component re-mounts
// on navigation, which covers any year-boundary edge case without extra state.
const CURRENT_YEAR = new Date().getFullYear()
// Anlage V is filed for a completed year, so open on last year. The current
// year is still listed (as "YTD") to check this year's figures so far.
const DEFAULT_YEAR = CURRENT_YEAR - 1
const AVAILABLE_YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i)

/******************************************************************************
                              Functions
******************************************************************************/

type PortfolioT = TFunction<"portfolio">

/** "2026 (YTD)" for the current year, the plain year otherwise. */
function formatTaxYear(t: PortfolioT, y: number): string {
  return y === CURRENT_YEAR ? t("anlageV.yearToDate", { year: y }) : String(y)
}

/** Chart axis label in whole euros, thousands as "€5k" (with a real minus sign). */
function formatEurShort(t: PortfolioT, v: number): string {
  if (Math.abs(v) >= 1000) {
    return t("anlageV.thousandsEur", {
      sign: v < 0 ? "\u2212" : "",
      value: formatNumber(Math.round(Math.abs(v) / 1000)),
    })
  }
  return formatMoney(v)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Anlage V rental income tax summary for a given year. */
function AnlageVTab(props: Readonly<IProps>) {
  const { propertyId, propertyAddress } = props
  const { t } = useTranslation("portfolio")
  const [year, setYear] = useState(DEFAULT_YEAR)
  const { data, isLoading, isError } = usePortfolioTaxSummary(propertyId, year)

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>{t("anlageV.loadErrorTitle")}</AlertTitle>
        <AlertDescription>{t("anlageV.loadErrorBody")}</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-lg font-medium text-muted-foreground">
          {t("anlageV.emptyTitle")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("anlageV.emptyBody")}
        </p>
      </div>
    )
  }

  const isRentalLoss = data.netTaxableIncome < 0
  const netColor = "text-foreground"

  const printDate = formatDate(new Date().toISOString())

  // Use total income (gross rent + other income) so chartData aligns with
  // net_taxable_income = total_income - total_werbungskosten.
  const totalIncome = data.grossRentIncome + data.otherIncome
  const chartData = [
    { name: t("anlageV.totalIncome"), amount: totalIncome },
    {
      name: t("anlageV.totalWerbungskosten"),
      amount: data.totalWerbungskosten,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Print-only header — hidden on screen, visible when printing */}
      <div className="hidden print:block">
        <Logo asLink={false} />
        <div className="mt-3">
          <h1 className="text-lg font-bold">
            {t("anlageV.printTitle", { year: formatTaxYear(t, year) })}
          </h1>
          {propertyAddress && (
            <p className="text-sm text-muted-foreground">{propertyAddress}</p>
          )}
        </div>
        <hr className="mt-3" />
      </div>

      {/* Year selector + Export button — hidden on print */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            {t("anlageV.taxYear")}
          </span>
          {AVAILABLE_YEARS.map((y) => (
            <Button
              key={y}
              variant={y === year ? "default" : "outline"}
              size="sm"
              onClick={() => setYear(y)}
            >
              {formatTaxYear(t, y)}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          {t("anlageV.exportPdf")}
        </Button>
      </div>

      {/* Info banner — hidden on print */}
      <Alert className="print:hidden" data-testid="anlage-v-info">
        <Info className="h-4 w-4" />
        <AlertDescription>
          {/* One paragraph: the description is a grid, so bare text and
              <strong> children would each land on their own row. */}
          <p>
            <Trans
              t={t}
              i18nKey="anlageV.info"
              values={{
                rate: formatRate(data.afaRatePercent),
                buildingValue: formatEur(data.buildingValue),
                landShare: formatRate(data.landSharePercent),
              }}
              components={{ strong: <strong /> }}
            />
          </p>
        </AlertDescription>
      </Alert>

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anlageV.grossRentIncome")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatEur(data.grossRentIncome)}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("anlageV.line9")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anlageV.totalWerbungskosten")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatMoney(-data.totalWerbungskosten)}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("anlageV.inclAfa", { amount: formatEur(data.afaDeduction) })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anlageV.netTaxableIncome")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${netColor}`}>
              {formatEur(data.netTaxableIncome)}
            </p>
            {isRentalLoss && (
              <p className="text-xs text-muted-foreground">
                {t("anlageV.rentalLoss")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Income vs Werbungskosten chart — hidden on print */}
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle>
            {t("anlageV.chartTitle", { year: formatTaxYear(t, year) })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart
              data={chartData}
              margin={{ top: 4, right: 8, bottom: 4, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis
                tickFormatter={(v: number) => formatEurShort(t, v)}
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatEur(Number(value)),
                  String(name),
                ]}
              />
              <Bar
                dataKey="amount"
                fill="var(--chart-1)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Anlage V line-item table */}
      <Card>
        <CardHeader>
          <CardTitle>{t("anlageV.lineItems")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("anlageV.line")}</TableHead>
                <TableHead>{t("common.description")}</TableHead>
                <TableHead className="text-right">
                  {t("common.amount")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.lineItems.map((item) => (
                <TableRow key={item.anlageVZeile ?? item.label}>
                  <TableCell className="text-muted-foreground">
                    {item.anlageVZeile ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium">{item.label}</TableCell>
                  <TableCell className="text-right">
                    {formatEur(item.amount)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="border-t-2 font-bold">
                <TableCell />
                <TableCell>{t("anlageV.netTaxableIncomeTotal")}</TableCell>
                <TableCell className={`text-right ${netColor}`}>
                  {formatEur(data.netTaxableIncome)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Screen-only disclaimer */}
      <p className="text-xs text-muted-foreground print:hidden">
        {t("anlageV.disclaimer")}
      </p>

      {/* Print-only footer — hidden on screen */}
      <div className="hidden print:block mt-4 border-t pt-3 text-xs text-muted-foreground space-y-1">
        <p>{t("anlageV.generatedBy", { date: printDate })}</p>
        <p>{t("anlageV.printDisclaimer")}</p>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AnlageVTab }
export default AnlageVTab
