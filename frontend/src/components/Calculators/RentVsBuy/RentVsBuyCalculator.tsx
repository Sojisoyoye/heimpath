import { useState } from "react"
import { useTranslation } from "react-i18next"
import { DEFAULT_STATE_CODE, GERMAN_STATES } from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { formatEur, parsePosFloat } from "@/common/utils"
import { formatRate } from "@/common/utils/formatters"
import { PartnerCta } from "@/components/Partners"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import useCustomToast from "@/hooks/useCustomToast"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import {
  CalculatorEmptyState,
  CalculatorSection,
  KeyNumberStrip,
  ResultRows,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"

/******************************************************************************
                              Constants
******************************************************************************/

const NOTARY_AND_REGISTRATION_RATE = 0.02 // ~2% fixed across all states
const DEFAULT_MAINTENANCE_RATE = 0.01 // 1% of property value p.a.
const NO_BREAK_EVEN_HORIZON = 30 // years to search for break-even

const INITIAL_FORM: IFormState = {
  propertyPrice: "",
  monthlyRent: "",
  state: DEFAULT_STATE_CODE,
  downPaymentPct: "20",
  mortgageRatePct: "3.8",
  loanTermYears: "25",
  holdingYears: "10",
  appreciationPct: "2.0",
  altReturnPct: "5.0",
  hausgeldMonthly: "200",
}

/******************************************************************************
                              Types
******************************************************************************/

interface IFormState {
  propertyPrice: string
  monthlyRent: string
  state: string
  downPaymentPct: string
  mortgageRatePct: string
  loanTermYears: string
  holdingYears: string
  appreciationPct: string
  altReturnPct: string
  hausgeldMonthly: string
}

interface IResult {
  monthlyBuyingCost: number
  monthlyRentCost: number
  netCostBuying: number
  netCostRenting: number
  breakEvenYear: number | null
  buyingWins: boolean
  savingsAtHorizon: number
  holdingYears: number
}

/******************************************************************************
                              Calculation helpers
******************************************************************************/

function annuityPayment(
  principal: number,
  annualRate: number,
  months: number,
): number {
  if (annualRate < 0.0001) return principal / months
  const r = annualRate / 12
  const f = (1 + r) ** months
  return (principal * r * f) / (f - 1)
}

// Remaining principal after paidMonths of an annuity loan
function loanBalance(
  principal: number,
  annualRate: number,
  totalMonths: number,
  paidMonths: number,
): number {
  if (paidMonths >= totalMonths) return 0
  if (annualRate < 0.0001) {
    return principal * (1 - paidMonths / totalMonths)
  }
  const r = annualRate / 12
  const totalFactor = (1 + r) ** totalMonths
  const paidFactor = (1 + r) ** paidMonths
  return (principal * (totalFactor - paidFactor)) / (totalFactor - 1)
}

function computeNetCosts(
  price: number,
  rent: number,
  transferTaxRate: number,
  downPct: number,
  rate: number,
  loanMonths: number,
  hausgeld: number,
  appreciationRate: number,
  altRate: number,
  years: number,
): { netBuying: number; netRenting: number } {
  const closingCostRate = transferTaxRate / 100 + NOTARY_AND_REGISTRATION_RATE
  const closingCosts = price * closingCostRate
  const downPayment = price * (downPct / 100)
  const loan = price - downPayment
  // loanMonthsActual caps mortgage payments at the loan term, not the holding period.
  // A buyer who holds past the loan term pays off the mortgage and stops making payments.
  const loanMonthsActual = Math.min(loanMonths, years * 12)
  const payment = annuityPayment(loan, rate, loanMonths)
  const maintenanceMonthly = (price * DEFAULT_MAINTENANCE_RATE) / 12
  // Non-mortgage running costs continue for the full holding period after payoff.
  const nonMortgageMonthly = hausgeld + maintenanceMonthly

  const exitValue = price * (1 + appreciationRate) ** years
  const remainingPrincipal = loanBalance(
    loan,
    rate,
    loanMonths,
    loanMonthsActual,
  )
  const equity = exitValue - remainingPrincipal

  const totalSpent =
    downPayment +
    closingCosts +
    payment * loanMonthsActual +
    nonMortgageMonthly * 12 * years
  const netBuying = totalSpent - equity

  const totalRent = rent * 12 * years
  const capitalInvested = downPayment + closingCosts
  const investmentGain = capitalInvested * ((1 + altRate) ** years - 1)
  const netRenting = totalRent - investmentGain

  return { netBuying, netRenting }
}

function computeResult(form: IFormState): IResult | null {
  const price = parsePosFloat(form.propertyPrice)
  const rent = parsePosFloat(form.monthlyRent)
  if (price <= 0 || rent <= 0) return null

  const stateData = GERMAN_STATES.find((s) => s.code === form.state)
  const transferTaxRate = stateData?.transferTaxRate ?? 5.0

  // downPct: 0% is a valid input (100% financing). Avoid parsePosFloat which
  // rejects 0, which would silently fall back to the 20 default.
  const parsedDown = parseFloat(form.downPaymentPct)
  const downPct = Math.min(
    Number.isFinite(parsedDown) && parsedDown >= 0 ? parsedDown : 20,
    100,
  )
  // 0% rate is valid (interest-free family loan). annuityPayment handles it.
  const parsedRate = parseFloat(form.mortgageRatePct)
  const rate =
    (Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate : 3.8) / 100
  const loanTermYears = parsePosFloat(form.loanTermYears) || 25
  const loanMonths = loanTermYears * 12
  const holdingYears = parsePosFloat(form.holdingYears) || 10
  // appreciationRate: negative is valid (property depreciation scenario).
  // parsePosFloat would strip the minus sign and invert the result.
  const parsedAppreciation = parseFloat(form.appreciationPct)
  const appreciationRate =
    (Number.isFinite(parsedAppreciation) ? parsedAppreciation : 2) / 100
  // altRate: 0% is a valid input (modelling no alternative investment).
  const parsedAlt = parseFloat(form.altReturnPct)
  const altRate =
    (Number.isFinite(parsedAlt) && parsedAlt >= 0 ? parsedAlt : 5) / 100
  const hausgeld = parsePosFloat(form.hausgeldMonthly)

  const { netBuying, netRenting } = computeNetCosts(
    price,
    rent,
    transferTaxRate,
    downPct,
    rate,
    loanMonths,
    hausgeld,
    appreciationRate,
    altRate,
    holdingYears,
  )

  const loan = price * (1 - downPct / 100)
  const payment = annuityPayment(loan, rate, loanMonths)
  const maintenanceMonthly = (price * DEFAULT_MAINTENANCE_RATE) / 12
  const monthlyBuyingCost = payment + hausgeld + maintenanceMonthly

  let breakEvenYear: number | null = null
  for (let yr = 1; yr <= NO_BREAK_EVEN_HORIZON; yr++) {
    const { netBuying: nb, netRenting: nr } = computeNetCosts(
      price,
      rent,
      transferTaxRate,
      downPct,
      rate,
      loanMonths,
      hausgeld,
      appreciationRate,
      altRate,
      yr,
    )
    if (nb < nr) {
      breakEvenYear = yr
      break
    }
  }

  const buyingWins = netBuying < netRenting
  const savingsAtHorizon = Math.abs(netBuying - netRenting)

  return {
    monthlyBuyingCost,
    monthlyRentCost: rent,
    netCostBuying: netBuying,
    netCostRenting: netRenting,
    breakEvenYear,
    buyingWins,
    savingsAtHorizon,
    holdingYears,
  }
}

/******************************************************************************
                              Sub-components
******************************************************************************/

interface IFormProps {
  form: IFormState
  onChange: (patch: Partial<IFormState>) => void
}

/** A number input in a form row, with an optional unit after it. */
function NumberRow(
  props: Readonly<{
    id: string
    label: string
    value: string
    onChange: (value: string) => void
    hint?: string
    placeholder?: string
    min?: number
    max?: number
  }>,
) {
  const { id, label, value, onChange, hint, placeholder, min, max } = props
  return (
    <FormRow htmlFor={id} label={label} hint={hint}>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </FormRow>
  )
}

function RentVsBuyForm({ form, onChange }: Readonly<IFormProps>) {
  const { t } = useTranslation("calculators")
  return (
    <div className="space-y-10">
      <CalculatorSection title={t("rentVsBuy.flatSection")} flush>
        <NumberRow
          id="rvb-price"
          label={t("rentVsBuy.priceLabel")}
          placeholder={t("rentVsBuy.pricePlaceholder")}
          min={0}
          value={form.propertyPrice}
          onChange={(v) => onChange({ propertyPrice: v })}
        />
        <NumberRow
          id="rvb-rent"
          label={t("rentVsBuy.rentLabel")}
          placeholder={t("rentVsBuy.rentPlaceholder")}
          min={0}
          value={form.monthlyRent}
          onChange={(v) => onChange({ monthlyRent: v })}
        />
        <FormRow htmlFor="rvb-state" label={t("rentVsBuy.stateLabel")}>
          <Select
            value={form.state}
            onValueChange={(v) => onChange({ state: v })}
          >
            <SelectTrigger id="rvb-state" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map((st) => (
                <SelectItem key={st.code} value={st.code}>
                  {t("rentVsBuy.stateOption", {
                    name: st.name,
                    rate: formatRate(st.transferTaxRate),
                  })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
      </CalculatorSection>

      <CalculatorSection
        title={t("rentVsBuy.loanSection")}
        description={t("rentVsBuy.loanDescription")}
      >
        <NumberRow
          id="rvb-down"
          label={t("rentVsBuy.downPaymentLabel")}
          min={0}
          max={100}
          value={form.downPaymentPct}
          onChange={(v) => onChange({ downPaymentPct: v })}
        />
        <NumberRow
          id="rvb-rate"
          label={t("rentVsBuy.rateLabel")}
          min={0}
          value={form.mortgageRatePct}
          onChange={(v) => onChange({ mortgageRatePct: v })}
        />
        <NumberRow
          id="rvb-term"
          label={t("rentVsBuy.termLabel")}
          min={1}
          value={form.loanTermYears}
          onChange={(v) => onChange({ loanTermYears: v })}
        />
        <NumberRow
          id="rvb-hold"
          label={t("rentVsBuy.holdingLabel")}
          min={1}
          value={form.holdingYears}
          onChange={(v) => onChange({ holdingYears: v })}
        />
        <NumberRow
          id="rvb-appre"
          label={t("rentVsBuy.appreciationLabel")}
          value={form.appreciationPct}
          onChange={(v) => onChange({ appreciationPct: v })}
        />
        <NumberRow
          id="rvb-alt"
          label={t("rentVsBuy.altReturnLabel")}
          value={form.altReturnPct}
          onChange={(v) => onChange({ altReturnPct: v })}
        />
        <NumberRow
          id="rvb-hausgeld"
          label={t("rentVsBuy.hausgeldLabel")}
          hint={t("rentVsBuy.hausgeldHint")}
          min={0}
          value={form.hausgeldMonthly}
          onChange={(v) => onChange({ hausgeldMonthly: v })}
        />
      </CalculatorSection>
    </div>
  )
}

interface IResultProps {
  result: IResult
}

function RentVsBuyResult({ result }: Readonly<IResultProps>) {
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { t } = useTranslation("calculators")
  const winner = result.buyingWins ? "buying" : "renting"
  const amounts = {
    amount: formatEur(result.savingsAtHorizon),
    years: result.holdingYears,
  }

  async function handleCopy() {
    const lines = [
      t("rentVsBuy.copy.title"),
      t(`rentVsBuy.copy.${winner}Wins`, { years: result.holdingYears }),
      t("rentVsBuy.copy.netBuying", {
        amount: formatEur(result.netCostBuying),
      }),
      t("rentVsBuy.copy.netRenting", {
        amount: formatEur(result.netCostRenting),
      }),
      t("rentVsBuy.copy.savings", { amount: amounts.amount }),
      result.breakEvenYear
        ? t("rentVsBuy.copy.breakEven", { year: result.breakEvenYear })
        : t("rentVsBuy.copy.noBreakEven", { years: NO_BREAK_EVEN_HORIZON }),
    ]
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      showSuccessToast(t("rentVsBuy.copied"))
    } catch {
      showErrorToast(t("rentVsBuy.copyFailed"))
    }
  }

  return (
    <div className="space-y-6" data-testid="rent-vs-buy-result">
      <div>
        <p className="text-[22px] font-semibold leading-snug tracking-[-0.01em] tabular-nums sm:text-2xl">
          {t(`rentVsBuy.verdict.${winner}`, amounts)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("rentVsBuy.verdictBasis")}
        </p>
      </div>

      <KeyNumberStrip
        numbers={[
          {
            label: t("rentVsBuy.monthlyBuying"),
            value: formatEur(result.monthlyBuyingCost),
            note: t("rentVsBuy.monthlyBuyingNote"),
          },
          {
            label: t("rentVsBuy.monthlyRenting"),
            value: formatEur(result.monthlyRentCost),
            note: t("rentVsBuy.monthlyRentingNote"),
          },
          {
            label: t("rentVsBuy.netBuying"),
            value: formatEur(result.netCostBuying),
            note: t("rentVsBuy.netBuyingNote"),
          },
          {
            label: t("rentVsBuy.netRenting"),
            value: formatEur(result.netCostRenting),
            note: t("rentVsBuy.netRentingNote"),
          },
        ]}
      />

      <ResultRows
        rows={[
          {
            label: t("rentVsBuy.breakEven"),
            hint: result.breakEvenYear
              ? t("rentVsBuy.breakEvenHint")
              : t("rentVsBuy.noBreakEvenHint", {
                  years: NO_BREAK_EVEN_HORIZON,
                }),
            value: result.breakEvenYear
              ? t("rentVsBuy.breakEvenYear", { year: result.breakEvenYear })
              : t("rentVsBuy.noBreakEvenValue", {
                  years: NO_BREAK_EVEN_HORIZON,
                }),
            strong: true,
          },
        ]}
      />

      <p className="text-xs text-muted-foreground">
        {t("rentVsBuy.assumptions", {
          rate: formatRate(DEFAULT_MAINTENANCE_RATE * 100),
        })}
      </p>

      <Button variant="outline" onClick={handleCopy}>
        {t("rentVsBuy.copyButton")}
      </Button>

      <PartnerCta category="mortgage" calculator="rent_vs_buy" />
    </div>
  )
}

/******************************************************************************
                              Main component
******************************************************************************/

function RentVsBuyCalculator() {
  const { t } = useTranslation("calculators")
  const [form, setForm] = useState<IFormState>(INITIAL_FORM)

  const result = computeResult(form)
  useTrackOnFirstChange(form, !!result, ANALYTICS_EVENTS.calculatorUsed, {
    calculator: ANALYTICS_CALCULATORS.rentVsBuy,
  })

  function handleChange(patch: Partial<IFormState>) {
    setForm((prev) => ({ ...prev, ...patch }))
  }

  return (
    <div className="space-y-10">
      <RentVsBuyForm form={form} onChange={handleChange} />
      <CalculatorSection title={t("rentVsBuy.resultSection")}>
        <div aria-live="polite">
          {result ? (
            <RentVsBuyResult result={result} />
          ) : (
            <CalculatorEmptyState>
              {t("rentVsBuy.emptyState")}
            </CalculatorEmptyState>
          )}
        </div>
      </CalculatorSection>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default RentVsBuyCalculator
