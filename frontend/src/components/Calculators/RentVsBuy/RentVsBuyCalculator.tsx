import { useState } from "react"
import { GERMAN_STATES } from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { formatEur, parsePosFloat } from "@/common/utils"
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
const DEFAULT_STATE = "NI" // Niedersachsen — median Grunderwerbsteuer (5%)
const NO_BREAK_EVEN_HORIZON = 30 // years to search for break-even

const INITIAL_FORM: IFormState = {
  propertyPrice: "",
  monthlyRent: "",
  state: DEFAULT_STATE,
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
  return (
    <div className="space-y-10">
      <CalculatorSection title="The flat and the rent" flush>
        <NumberRow
          id="rvb-price"
          label="Property price (€)"
          placeholder="e.g. 450,000"
          min={0}
          value={form.propertyPrice}
          onChange={(v) => onChange({ propertyPrice: v })}
        />
        <NumberRow
          id="rvb-rent"
          label="Rent for a similar flat (€/month)"
          placeholder="e.g. 1,800"
          min={0}
          value={form.monthlyRent}
          onChange={(v) => onChange({ monthlyRent: v })}
        />
        <FormRow htmlFor="rvb-state" label="German state">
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
                  {st.name} — {st.transferTaxRate}% Grunderwerbsteuer
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
      </CalculatorSection>

      <CalculatorSection
        title="Loan and assumptions"
        description="Typical values are filled in; change them to match your offer."
      >
        <NumberRow
          id="rvb-down"
          label="Down payment (%)"
          min={0}
          max={100}
          value={form.downPaymentPct}
          onChange={(v) => onChange({ downPaymentPct: v })}
        />
        <NumberRow
          id="rvb-rate"
          label="Mortgage rate (%)"
          min={0}
          value={form.mortgageRatePct}
          onChange={(v) => onChange({ mortgageRatePct: v })}
        />
        <NumberRow
          id="rvb-term"
          label="Loan term (years)"
          min={1}
          value={form.loanTermYears}
          onChange={(v) => onChange({ loanTermYears: v })}
        />
        <NumberRow
          id="rvb-hold"
          label="Years you stay"
          min={1}
          value={form.holdingYears}
          onChange={(v) => onChange({ holdingYears: v })}
        />
        <NumberRow
          id="rvb-appre"
          label="Value growth (% a year)"
          value={form.appreciationPct}
          onChange={(v) => onChange({ appreciationPct: v })}
        />
        <NumberRow
          id="rvb-alt"
          label="Return on savings (% a year)"
          value={form.altReturnPct}
          onChange={(v) => onChange({ altReturnPct: v })}
        />
        <NumberRow
          id="rvb-hausgeld"
          label="Hausgeld and running costs (€/month)"
          hint="Service charge for flats (Hausgeld). Enter 0 for a house."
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

  const verdictLabel = result.buyingWins
    ? `Buying saves you ${formatEur(result.savingsAtHorizon)} over ${result.holdingYears} years`
    : `Renting saves you ${formatEur(result.savingsAtHorizon)} over ${result.holdingYears} years`

  async function handleCopy() {
    const winner = result.buyingWins ? "Buying" : "Renting"
    const lines = [
      "Rent vs. Buy Analysis — HeimPath",
      `At ${result.holdingYears}-year horizon: ${winner} wins`,
      `Net cost of buying: ${formatEur(result.netCostBuying)}`,
      `Net cost of renting: ${formatEur(result.netCostRenting)}`,
      `Savings: ${formatEur(result.savingsAtHorizon)}`,
      result.breakEvenYear
        ? `Break-even: year ${result.breakEvenYear}`
        : `No break-even within ${NO_BREAK_EVEN_HORIZON} years`,
    ]
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      showSuccessToast("Analysis copied to clipboard")
    } catch {
      showErrorToast("Could not copy to clipboard")
    }
  }

  return (
    <div className="space-y-6" data-testid="rent-vs-buy-result">
      <div>
        <p className="text-[22px] font-semibold leading-snug tracking-[-0.01em] tabular-nums sm:text-2xl">
          {verdictLabel}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Based on net cost after selling and what your savings could earn
        </p>
      </div>

      <KeyNumberStrip
        numbers={[
          {
            label: "Monthly: buying",
            value: formatEur(result.monthlyBuyingCost),
            note: "Loan, Hausgeld, upkeep",
          },
          {
            label: "Monthly: renting",
            value: formatEur(result.monthlyRentCost),
            note: "Cold rent",
          },
          {
            label: "Net cost of buying",
            value: formatEur(result.netCostBuying),
            note: "Paid out minus equity",
          },
          {
            label: "Net cost of renting",
            value: formatEur(result.netCostRenting),
            note: "Rent minus savings growth",
          },
        ]}
      />

      <ResultRows
        rows={[
          {
            label: "Break-even point",
            hint: result.breakEvenYear
              ? "Buying is cheaper from this year onward"
              : `Buying does not break even within ${NO_BREAK_EVEN_HORIZON} years under these assumptions`,
            value: result.breakEvenYear
              ? `Year ${result.breakEvenYear}`
              : `>${NO_BREAK_EVEN_HORIZON} years`,
            strong: true,
          },
        ]}
      />

      <p className="text-xs text-muted-foreground">
        Net costs include all outflows less asset value at exit. A 1% annual
        interior maintenance reserve (kitchen, bathroom, flooring) is added on
        top of Hausgeld, which covers building-level costs. Renting opportunity
        cost assumes down payment and closing costs are invested at the stated
        return. This is not financial advice.
      </p>

      <Button variant="outline" onClick={handleCopy}>
        Copy analysis
      </Button>

      <PartnerCta category="mortgage" calculator="rent_vs_buy" />
    </div>
  )
}

/******************************************************************************
                              Main component
******************************************************************************/

function RentVsBuyCalculator() {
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
      <CalculatorSection title="Buying or renting">
        <div aria-live="polite">
          {result ? (
            <RentVsBuyResult result={result} />
          ) : (
            <CalculatorEmptyState>
              Enter a property price and a monthly rent to see the comparison.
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
