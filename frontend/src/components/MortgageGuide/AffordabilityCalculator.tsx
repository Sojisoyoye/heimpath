/**
 * Interactive mortgage affordability calculator for foreign buyers.
 * Pure client-side computation — no API calls required.
 */

import { AlertTriangle, Calculator, CheckCircle2, Copy } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import { formatEur, parsePosFloat } from "@/common/utils"
import { formatRate } from "@/common/utils/formatters"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { PartnerCta } from "@/components/Partners"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Constants
******************************************************************************/

const ANNUAL_RATE = 0.038 // Typical fixed rate, Apr 2026
const LOAN_MONTHS = 300 // 25-year standard term
const CLOSING_COST_RATE = 0.11 // Grunderwerbsteuer + notary + agent
const DTI_LIMIT = 0.35 // German banks: max 35% gross income to debt
const LOAN_YEARS = LOAN_MONTHS / 12

// Conservative midpoint LTV values per residency; full ranges shown in the
// eligibility guide above (mortgageGuide.profiles in the guides namespace).
const LTV_BY_RESIDENCY = {
  "german-citizen": 0.8,
  "eu-eea": 0.75,
  "non-eu-resident": 0.65,
  "non-resident": 0.55,
} as const satisfies Record<string, number>

type Residency = keyof typeof LTV_BY_RESIDENCY

const RESIDENCIES = Object.keys(LTV_BY_RESIDENCY) as Residency[]

const VERDICT_CONFIG = {
  green: { Icon: CheckCircle2, iconClass: "text-primary" },
  amber: { Icon: AlertTriangle, iconClass: "text-foreground" },
} as const

/******************************************************************************
                              Pure helpers
******************************************************************************/

function isResidency(value: string): value is Residency {
  return value in LTV_BY_RESIDENCY
}

/** A fraction as a percentage in the active language: 0.038 -> "3.8%". */
function percent(fraction: number): string {
  return formatRate(Math.round(fraction * 1000) / 10)
}

/** Rate, term, DTI and closing-cost values for the copy. */
function assumptionValues() {
  return {
    rate: percent(ANNUAL_RATE),
    years: LOAN_YEARS,
    dti: percent(DTI_LIMIT),
    closingCosts: percent(CLOSING_COST_RATE),
  }
}

function annuityPayment(principal: number): number {
  const r = ANNUAL_RATE / 12
  const factor = (1 + r) ** LOAN_MONTHS
  return (principal * r * factor) / (factor - 1)
}

function maxLoanFromIncome(grossAnnual: number): number {
  const monthlyCapacity = (grossAnnual / 12) * DTI_LIMIT
  const r = ANNUAL_RATE / 12
  const factor = (1 + r) ** LOAN_MONTHS
  return (monthlyCapacity * (factor - 1)) / (r * factor)
}

/******************************************************************************
                              Types
******************************************************************************/

interface IFormState {
  income: string
  partnerIncome: string
  showPartner: boolean
  equity: string
  residency: string
  targetPrice: string
}

interface IResult {
  maxLoan: number
  maxProperty: number
  monthlyPayment: number
  verdict: "green" | "amber"
  // true when income caps the loan — equity increase won't help
  isIncomeBound: boolean
  // null = target affordable; "equity" = savings gap; "income" = DTI exceeded;
  // "both" = equity gap AND income insufficient (both constraints violated)
  targetBlocker: "equity" | "income" | "both" | null
  targetGap: number
}

/******************************************************************************
                              Calculation
******************************************************************************/

function computeResult(form: IFormState): IResult | null {
  if (!isResidency(form.residency)) return null // not selected yet
  const ltv = LTV_BY_RESIDENCY[form.residency]

  const income = parsePosFloat(form.income)
  const partner = form.showPartner ? parsePosFloat(form.partnerIncome) : 0
  const totalIncome = income + partner
  const equity = parsePosFloat(form.equity)
  const target = parsePosFloat(form.targetPrice)

  if (totalIncome <= 0 || equity <= 0) return null

  // Equity constraint: savings must cover down payment + closing costs
  const downPaymentRate = 1 - ltv + CLOSING_COST_RATE
  const maxPropFromEquity = equity / downPaymentRate
  // Income constraint: monthly payment must stay within DTI limit
  const maxPropFromIncome = maxLoanFromIncome(totalIncome) / ltv

  const isIncomeBound = maxPropFromIncome <= maxPropFromEquity
  const maxProperty = Math.min(maxPropFromEquity, maxPropFromIncome)
  const maxLoan = maxProperty * ltv
  const monthlyPayment = annuityPayment(maxLoan)
  const dti = monthlyPayment / (totalIncome / 12)

  const verdict = dti <= 0.3 ? "green" : "amber"

  // Target price analysis — surface all active constraints independently
  let targetBlocker: IResult["targetBlocker"] = null
  let targetGap = 0
  if (target > 0) {
    const neededEquity = target * downPaymentRate
    const incomeOk =
      annuityPayment(target * ltv) <= (totalIncome / 12) * DTI_LIMIT
    targetGap = Math.max(0, neededEquity - equity)
    const equityShort = targetGap > 0
    if (equityShort && !incomeOk) {
      targetBlocker = "both"
    } else if (equityShort) {
      targetBlocker = "equity"
    } else if (!incomeOk) {
      targetBlocker = "income"
    }
  }

  return {
    maxLoan,
    maxProperty,
    monthlyPayment,
    verdict,
    isIncomeBound,
    targetBlocker,
    targetGap,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

interface IAffordabilityFormProps {
  form: IFormState
  onChange: (patch: Partial<IFormState>) => void
}

function AffordabilityForm({
  form,
  onChange,
}: Readonly<IAffordabilityFormProps>) {
  const { t } = useTranslation("guides")

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="calc-residency">
          {t("affordability.residencyLabel")}
        </Label>
        <Select
          value={form.residency}
          onValueChange={(v) => onChange({ residency: v })}
        >
          <SelectTrigger id="calc-residency">
            <SelectValue
              placeholder={t("affordability.residencyPlaceholder")}
            />
          </SelectTrigger>
          <SelectContent>
            {RESIDENCIES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`affordability.residency.${value}`, {
                  ltv: percent(LTV_BY_RESIDENCY[value]),
                })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {t("affordability.residencyHint")}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="calc-income">{t("affordability.income")}</Label>
        <Input
          id="calc-income"
          type="number"
          min={0}
          placeholder={t("affordability.incomePlaceholder")}
          value={form.income}
          onChange={(e) => onChange({ income: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            checked={form.showPartner}
            onChange={(e) => onChange({ showPartner: e.target.checked })}
          />
          {t("affordability.includePartner")}
        </label>
        {form.showPartner && (
          <div className="space-y-1.5 pl-6">
            <Label htmlFor="calc-partner">
              {t("affordability.partnerIncome")}
            </Label>
            <Input
              id="calc-partner"
              type="number"
              min={0}
              placeholder={t("affordability.partnerPlaceholder")}
              value={form.partnerIncome}
              onChange={(e) => onChange({ partnerIncome: e.target.value })}
            />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="calc-equity">{t("affordability.equity")}</Label>
        <Input
          id="calc-equity"
          type="number"
          min={0}
          placeholder={t("affordability.equityPlaceholder")}
          value={form.equity}
          onChange={(e) => onChange({ equity: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          {t("affordability.equityHint", {
            closingCosts: percent(CLOSING_COST_RATE),
          })}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="calc-target">
          {t("affordability.target")}{" "}
          <span className="font-normal text-muted-foreground">
            {t("affordability.optional")}
          </span>
        </Label>
        <Input
          id="calc-target"
          type="number"
          min={0}
          placeholder={t("affordability.targetPlaceholder")}
          value={form.targetPrice}
          onChange={(e) => onChange({ targetPrice: e.target.value })}
        />
      </div>
    </div>
  )
}

interface IAffordabilityResultProps {
  result: IResult
  hasTarget: boolean
}

function AffordabilityResult({
  result,
  hasTarget,
}: Readonly<IAffordabilityResultProps>) {
  const { t } = useTranslation(["guides", "disclaimer"])
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const config = VERDICT_CONFIG[result.verdict]
  const { Icon } = config
  const verdictLabel = t(`affordability.verdict.${result.verdict}`)
  const values = assumptionValues()
  const equityShort =
    result.targetBlocker === "equity" || result.targetBlocker === "both"
  const incomeShort =
    result.targetBlocker === "income" || result.targetBlocker === "both"

  async function handleCopy() {
    const lines = [
      t("affordability.export.heading"),
      t("affordability.export.maxProperty", {
        amount: formatEur(result.maxProperty),
      }),
      t("affordability.export.maxLoan", { amount: formatEur(result.maxLoan) }),
      t("affordability.export.monthlyPayment", {
        ...values,
        amount: formatEur(result.monthlyPayment),
      }),
      t("affordability.export.verdict", { verdict: verdictLabel }),
    ]
    if (hasTarget && equityShort) {
      lines.push(
        t("affordability.export.equityGap", {
          amount: formatEur(result.targetGap),
        }),
      )
    }
    if (hasTarget && incomeShort) {
      lines.push(t("affordability.export.incomeGap", values))
    }
    lines.push("", t("disclaimer:financialExport"))
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      showSuccessToast(t("affordability.copied"))
    } catch {
      showErrorToast(t("affordability.copyFailed"))
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 text-foreground">
        <div className="flex items-center gap-2 font-semibold">
          <Icon
            aria-hidden="true"
            className={`h-5 w-5 shrink-0 ${config.iconClass}`}
          />
          {verdictLabel}
        </div>
        {result.isIncomeBound && (
          <p className="mt-1 pl-7 text-xs text-muted-foreground">
            {t("affordability.incomeBound")}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">
            {t("affordability.maxProperty")}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatEur(result.maxProperty)}
          </p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">
            {t("affordability.maxLoan")}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatEur(result.maxLoan)}
          </p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">
            {t("affordability.monthlyPayment")}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatEur(result.monthlyPayment)}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("affordability.terms", values)}
          </p>
        </div>
      </div>

      {hasTarget && (
        <div className="rounded-lg border p-4 text-foreground">
          {result.targetBlocker === null ? (
            <p className="flex items-center gap-2 text-sm">
              <CheckCircle2
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-primary"
              />
              {t("affordability.targetOk")}
            </p>
          ) : (
            <div className="text-sm">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                />
                {t(`affordability.blocker.${result.targetBlocker}`)}
              </p>
              {equityShort && (
                <p className="mt-1 pl-6">
                  <Trans
                    t={t}
                    i18nKey="affordability.equityGap"
                    values={{ amount: formatEur(result.targetGap) }}
                    components={{ strong: <strong /> }}
                  />
                </p>
              )}
              {incomeShort && (
                <p className="mt-1 pl-6">
                  {t("affordability.incomeGap", values)}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {t("affordability.assumptions", values)}
      </p>

      <Button variant="outline" size="sm" onClick={handleCopy}>
        <Copy className="mr-1.5 h-4 w-4" />
        {t("affordability.copy")}
      </Button>

      <PartnerCta
        category="mortgage"
        calculator="affordability"
        amount={result.maxLoan}
      />
    </div>
  )
}

/******************************************************************************
                              Main component
******************************************************************************/

const INITIAL_FORM: IFormState = {
  income: "",
  partnerIncome: "",
  showPartner: false,
  equity: "",
  residency: "",
  targetPrice: "",
}

/** Interactive mortgage affordability calculator embedded in the mortgage guide. */
function AffordabilityCalculator() {
  const { t } = useTranslation("guides")
  const [form, setForm] = useState<IFormState>(INITIAL_FORM)

  const result = computeResult(form)
  const hasTarget = parsePosFloat(form.targetPrice) > 0

  function handleChange(patch: Partial<IFormState>) {
    setForm((prev) => ({ ...prev, ...patch }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calculator aria-hidden="true" className="h-5 w-5 text-primary" />
          {t("affordability.title")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("affordability.intro")}
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid gap-8 lg:grid-cols-2">
          <AffordabilityForm form={form} onChange={handleChange} />
          {result ? (
            <AffordabilityResult result={result} hasTarget={hasTarget} />
          ) : (
            <div className="flex items-center justify-center rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              {t("affordability.empty")}
            </div>
          )}
        </div>
        <LegalDisclaimer
          variant="financial"
          layout="compact"
          className="mt-6"
        />
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default AffordabilityCalculator
