/**
 * Mortgage Sale Profit Card
 * Estimates equity and net sale proceeds if the user sells after 10 years
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { EUR_FORMATTER_0, formatRate } from "@/common/utils/formatters"
import { Input } from "@/components/ui/input"
import type { MortgageResult } from "@/models/mortgageAmortisation"
import { CalculatorSection, ResultRows } from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"

interface IProps {
  result: MortgageResult
  propertyPrice: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const SALE_YEAR = 10
const AGENT_COMMISSION_RATE = 0.0357 // ~3.57% incl. VAT (typical German Maklercourtage)

const CURRENCY = EUR_FORMATTER_0

/******************************************************************************
                              Functions
******************************************************************************/

function computeSaleProfit(
  propertyPrice: number,
  appreciationPct: number,
  remainingBalance: number,
): {
  estimatedValue: number
  grossEquity: number
  agentCommission: number
  netProceeds: number
} {
  const estimatedValue =
    propertyPrice * (1 + appreciationPct / 100) ** SALE_YEAR
  const agentCommission = estimatedValue * AGENT_COMMISSION_RATE
  const grossEquity = estimatedValue - remainingBalance
  const netProceeds = grossEquity - agentCommission
  return {
    estimatedValue,
    grossEquity,
    agentCommission,
    netProceeds,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "If you sell after 10 years" sale proceeds estimator. */
function MortgageSaleProfitCard(props: Readonly<IProps>) {
  const { result, propertyPrice } = props
  const [appreciationPct, setAppreciationPct] = useState("2")
  const { t } = useTranslation("calculators")

  const balanceRow = result.schedule[SALE_YEAR - 1]
  const remainingBalance = balanceRow?.remainingBalance ?? 0

  const appreciation = Number.parseFloat(appreciationPct) || 0
  const { estimatedValue, agentCommission, grossEquity, netProceeds } =
    computeSaleProfit(propertyPrice, appreciation, remainingBalance)

  return (
    <CalculatorSection
      title={t("mortgage.sale.title", { years: SALE_YEAR })}
      description={t("mortgage.sale.description")}
    >
      <FormRow
        htmlFor="appreciation-rate"
        label={t("mortgage.sale.growthLabel")}
      >
        <Input
          id="appreciation-rate"
          type="number"
          min="0"
          max="10"
          step="0.5"
          value={appreciationPct}
          onChange={(e) => setAppreciationPct(e.target.value)}
          className="w-24"
        />
      </FormRow>

      <ResultRows
        rows={[
          {
            label: t("mortgage.sale.estimatedValue"),
            value: CURRENCY.format(estimatedValue),
          },
          {
            label: t("mortgage.sale.loanOwed", { year: SALE_YEAR }),
            value: `− ${CURRENCY.format(remainingBalance)}`,
          },
          {
            label: t("mortgage.sale.equity"),
            value: CURRENCY.format(grossEquity),
            strong: true,
          },
          {
            label: t("mortgage.sale.agent"),
            value: `− ${CURRENCY.format(agentCommission)}`,
          },
          {
            label: t("mortgage.sale.netProceeds"),
            value: CURRENCY.format(netProceeds),
            strong: true,
            tone: netProceeds < 0 ? "loss" : undefined,
          },
        ]}
      />

      <p className="text-xs text-muted-foreground">
        {t("mortgage.sale.assumptions", {
          years: SALE_YEAR,
          growth: formatRate(appreciation),
        })}
      </p>
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageSaleProfitCard }
