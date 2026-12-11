/**
 * Verdict sentence unit tests (in-app UX redesign PR 6).
 *
 * The repo has no unit test runner, so these run under Playwright's test
 * runner without a browser page: they import the pure verdict module directly.
 */

import { expect, test } from "@playwright/test"
import { formatMoney, wholeEuros } from "../src/common/utils/formatters"
import {
  buildLedger,
  type ILedgerSource,
} from "../src/components/Calculators/PropertyEvaluationCalculator/result/ledger"
import { severityTag } from "../src/components/Calculators/PropertyEvaluationCalculator/result/severity"
import {
  buildVerdict,
  cashNeededNote,
  formatMonthlyShort,
  formatPercent,
  type IVerdictInput,
  netYield,
} from "../src/components/Calculators/PropertyEvaluationCalculator/result/verdict"

const MINUS = "−"

/** The Leipzig-Gohlis example from the approved mockup. */
const GOHLIS: IVerdictInput = {
  purpose: "rent_out",
  monthlyAfterTax: -89.165,
  monthlyBeforeTax: -147.8,
  monthlyOwnerCost: 940.6,
  monthlyRepayment: 252,
}

test.describe("verdict sentence", () => {
  test("negative cashflow: costs you, in red, with the yearly top-up", () => {
    const v = buildVerdict(GOHLIS)
    expect(v.sentence).toBe("This apartment costs you €89 a month.")
    expect(v.amount).toBe("€89")
    expect(v.tone).toBe("loss")
    expect(v.support).toBe(
      "After tax, the rent doesn't cover the loan and the running costs. You'd top up about €1,070 a year from your own pocket.",
    )
  })

  test("positive cashflow: pays you, not in red", () => {
    const v = buildVerdict({
      ...GOHLIS,
      monthlyAfterTax: 2.4,
      monthlyBeforeTax: 12,
    })
    expect(v.sentence).toBe("This apartment pays you €2 a month.")
    expect(v.tone).toBe("gain")
    // Twelve times the monthly figure, rounded once: 2.4 × 12 = 28.8.
    expect(v.support).toContain("with about €29 a year left over")
  })

  test("positive only thanks to tax savings says so", () => {
    const v = buildVerdict({
      ...GOHLIS,
      monthlyAfterTax: 40,
      monthlyBeforeTax: -20,
    })
    expect(v.sentence).toBe("This apartment pays you €40 a month.")
    expect(v.support).toContain("Before tax you'd top up €20 a month")
  })

  test("negative only because of tax says so", () => {
    const v = buildVerdict({
      ...GOHLIS,
      monthlyAfterTax: -15,
      monthlyBeforeTax: 30,
    })
    expect(v.sentence).toBe("This apartment costs you €15 a month.")
    expect(v.support).toContain("tax on the rental profit")
  })

  test("around zero: pays for itself, no amount", () => {
    const v = buildVerdict({ ...GOHLIS, monthlyAfterTax: -0.4 })
    expect(v.sentence).toBe("This apartment roughly pays for itself.")
    expect(v.amount).toBe("")
    expect(v.tone).toBe("neutral")
  })

  test("owner-occupier: what owning costs, never red", () => {
    const v = buildVerdict({ ...GOHLIS, purpose: "live_in" })
    expect(v.sentence).toBe("Owning this apartment costs €941 a month.")
    expect(v.tone).toBe("neutral")
    expect(v.support).toContain("€252 of it is repayment")
  })

  test("the sentence never contains a hyphen-minus or cents", () => {
    for (const monthlyAfterTax of [-1234.56, -89.17, 0.2, 7.5, 1999.99]) {
      const v = buildVerdict({ ...GOHLIS, monthlyAfterTax })
      expect(v.sentence).not.toMatch(/-|\.\d\d/)
    }
  })
})

test.describe("result number helpers", () => {
  test("short monthly result uses a real minus or an explicit plus", () => {
    expect(formatMonthlyShort(-89.17)).toBe(`${MINUS}€89/mo`)
    expect(formatMonthlyShort(2.4)).toBe("+€2/mo")
  })

  test("percent and net yield", () => {
    expect(formatPercent(0.037)).toBe("3.7%")
    // Nettorendite: (rent − owner costs) over price plus buying costs.
    const net = netYield({
      totalInvestment: 210_000,
      monthlyCashflowPretax: -147.8,
      monthlyDebtService: 705.6,
    })
    expect(formatPercent(net)).toBe("3.2%")
  })

  test("cash needed note follows the loan", () => {
    expect(cashNeededNote(80, false)).toBe("20% deposit + buying costs")
    expect(cashNeededNote(100, false)).toBe("Buying costs only")
    expect(cashNeededNote(100, true)).toBe(
      "The loan covers price and buying costs",
    )
  })
})

test.describe("red flag severity tags", () => {
  test("high is High risk in red; warning is Check; info is Ask", () => {
    expect(severityTag("high")).toEqual({
      label: "High risk",
      variant: "destructive",
    })
    expect(severityTag("warning")).toEqual({
      label: "Check",
      variant: "default",
    })
    expect(severityTag("info")).toEqual({ label: "Ask", variant: "default" })
  })

  test("an unknown severity stays neutral", () => {
    expect(severityTag("serious")).toEqual({ label: "Ask", variant: "default" })
  })
})

/** The Gohlis result fields the ledger reads (backend values, unrounded). */
const GOHLIS_LEDGER: ILedgerSource = {
  warmRentMonthly: 792.8,
  totalHausgeldMonthly: 235,
  monthlyInterestYr1: 453.6,
  monthlyRepaymentYr1: 252,
  monthlyTaxBenefit: 58.634,
  loanAmount: 151200,
  personalMarginalTaxRate: 0.42,
}

/** A ledger whose after-tax total lands on `total` (tax fills the gap). */
function ledgerWithTotal(total: number) {
  return buildLedger(
    { ...GOHLIS_LEDGER, monthlyTaxBenefit: total + 147.8 },
    3.6,
    false,
  )
}

test.describe("whole euros: one rounding everywhere", () => {
  test("half away from zero, never minus zero", () => {
    expect(wholeEuros(-0.4)).toBe(0)
    expect(Object.is(wholeEuros(-0.4), -0)).toBe(false)
    expect(wholeEuros(-0.5)).toBe(-1)
    expect(wholeEuros(-89.5)).toBe(-90)
    expect(wholeEuros(89.5)).toBe(90)
  })

  test("the formatter rounds the same way", () => {
    expect(formatMoney(-0.4)).toBe("€0")
    expect(formatMoney(-0.5)).toBe(`${MINUS}€1`)
    expect(formatMoney(-89.5)).toBe(`${MINUS}€90`)
    expect(formatMoney(-0.004, { cents: true })).toBe("€0.00")
  })
})

test.describe("monthly ledger", () => {
  test("Gohlis: every row in cents and the rows add up exactly", () => {
    const ledger = buildLedger(GOHLIS_LEDGER, 3.6, false)
    const amounts = ledger.rows.map((r) => [r.label, r.amount])
    expect(amounts).toEqual([
      ["Warm rent you receive", 792.8],
      ["Hausgeld and running costs", -235],
      ["Loan interest", -453.6],
      ["Loan repayment", -252],
      ["Before tax", -147.8],
      ["Tax you save", 58.63],
      ["Per month, after tax", -89.17],
    ])
    const [rent, costs, interest, repayment, before, tax, total] =
      ledger.rows.map((r) => Math.round(r.amount * 100))
    expect(rent + costs + interest + repayment).toBe(before)
    expect(before + tax).toBe(total)
    expect(ledger.total).toBe(-89.17)
    expect(ledger.beforeTax).toBe(-147.8)
    expect(ledger.rows[1].hint).toBeUndefined()
    expect(ledger.rows[2].hint).toBe("3.6% on €151,200")
    expect(ledger.rows[5].hint).toContain("at 42%")
  })

  test("rounded rows still add up when the raw values don't", () => {
    const ledger = buildLedger(
      {
        ...GOHLIS_LEDGER,
        warmRentMonthly: 800.004,
        totalHausgeldMonthly: 100.004,
        monthlyInterestYr1: 300.004,
        monthlyRepaymentYr1: 200.004,
        monthlyTaxBenefit: 0.006,
      },
      3,
      false,
    )
    // Raw: 199.988 + 0.006 = 199.994. Shown rows: 800 − 100 − 300 − 200 = 200.
    expect(ledger.beforeTax).toBe(200)
    expect(ledger.total).toBe(200.01)
  })

  test("tax you pay when the tax effect is negative", () => {
    const ledger = buildLedger(
      { ...GOHLIS_LEDGER, monthlyTaxBenefit: -20 },
      3.6,
      false,
    )
    expect(ledger.rows[5].label).toBe("Tax you pay")
    expect(ledger.rows[5].hint).toContain("on the rental profit")
  })

  test("owner-occupier: costs only, the total is what owning costs", () => {
    const ledger = buildLedger(GOHLIS_LEDGER, 3.6, true)
    expect(ledger.rows.map((r) => r.label)).toEqual([
      "Hausgeld and running costs",
      "Loan interest",
      "Loan repayment",
      "Per month",
    ])
    expect(ledger.total).toBe(-940.6)
    expect(ledger.ownerCost).toBe(940.6)
    expect(ledger.repayment).toBe(252)
  })

  for (const [raw, sentence, short] of [
    [-0.4, "This apartment roughly pays for itself.", "€0/mo"],
    [-0.5, "This apartment costs you €1 a month.", `${MINUS}€1/mo`],
    [-89.5, "This apartment costs you €90 a month.", `${MINUS}€90/mo`],
  ] as const) {
    test(`${raw}: the verdict, the bar and the breakdown title agree`, () => {
      const ledger = ledgerWithTotal(raw)
      expect(ledger.total).toBe(raw)
      const v = buildVerdict({ ...GOHLIS, monthlyAfterTax: ledger.total })
      expect(v.sentence).toBe(sentence)
      expect(formatMonthlyShort(ledger.total)).toBe(short)
      // The key number and the breakdown title show the same whole euros.
      const shown = formatMoney(Math.abs(ledger.total))
      if (wholeEuros(ledger.total) !== 0) expect(v.amount).toBe(shown)
    })
  }
})
