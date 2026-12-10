/**
 * Monthly ledger for the evaluation result: the rows of "How the €89 adds up"
 * and the monthly figures every other part of the result shows.
 *
 * Every row is rounded to cents first and the sums are taken from the rounded
 * rows, so the displayed rows always add up exactly. The verdict, the key
 * numbers and the mobile bar use the same total, so they always agree.
 *
 * Pure functions only: no React, no `@/` imports, so the Playwright unit spec
 * (tests/evaluation-verdict.spec.ts) can import this file directly.
 */

import { formatMoney, roundCents } from "../../../../common/utils/formatters"

/******************************************************************************
                              Types
******************************************************************************/

/** The result fields the ledger reads. */
export interface ILedgerSource {
  warmRentMonthly: number
  totalHausgeldMonthly: number
  monthlyInterestYr1: number
  monthlyRepaymentYr1: number
  monthlyTaxBenefit: number
  loanAmount: number
  /** 0.42 for 42%. */
  personalMarginalTaxRate: number
}

export interface ILedgerRow {
  label: string
  hint?: string
  /** Rounded to cents. */
  amount: number
  kind?: "sum" | "total"
  /** Show "+" on positive amounts. */
  signed?: boolean
}

export interface ILedger {
  rows: ILedgerRow[]
  /** Investors: per month before tax. Owner-occupiers: minus the cost. */
  beforeTax: number
  /**
   * The headline: investors' per month after tax, owner-occupiers' monthly
   * cost as a negative number.
   */
  total: number
  /** Owner-occupiers' monthly cost as a positive number (0 for investors). */
  ownerCost: number
  /** Loan repayment per month, rounded to cents. */
  repayment: number
}

/******************************************************************************
                              Functions
******************************************************************************/

function loanRows(
  source: ILedgerSource,
  interestRatePercent: number,
): ILedgerRow[] {
  return [
    {
      label: "Loan interest",
      hint: `${interestRatePercent}% on ${formatMoney(source.loanAmount)}`,
      amount: -roundCents(source.monthlyInterestYr1),
    },
    {
      label: "Loan repayment",
      hint: "goes into your equity",
      amount: -roundCents(source.monthlyRepaymentYr1),
    },
  ]
}

function sumRows(rows: ILedgerRow[]): number {
  return roundCents(rows.reduce((sum, row) => sum + row.amount, 0))
}

function investorLedger(
  source: ILedgerSource,
  interestRatePercent: number,
): ILedger {
  const costRows: ILedgerRow[] = [
    {
      label: "Warm rent you receive",
      amount: roundCents(source.warmRentMonthly),
    },
    {
      label: "Hausgeld and running costs",
      amount: -roundCents(source.totalHausgeldMonthly),
    },
    ...loanRows(source, interestRatePercent),
  ]
  const beforeTax = sumRows(costRows)
  const tax = roundCents(source.monthlyTaxBenefit)
  const total = roundCents(beforeTax + tax)
  const taxRate = Math.round(source.personalMarginalTaxRate * 100)
  const saves = tax >= 0
  return {
    rows: [
      ...costRows,
      { label: "Before tax", amount: beforeTax, kind: "sum" },
      {
        label: saves ? "Tax you save" : "Tax you pay",
        hint: saves
          ? `the rental loss after depreciation (AfA) lowers your income tax, at ${taxRate}%`
          : `on the rental profit after depreciation (AfA), at ${taxRate}%`,
        amount: tax,
        signed: true,
      },
      { label: "Per month, after tax", amount: total, kind: "total" },
    ],
    beforeTax,
    total,
    ownerCost: 0,
    repayment: roundCents(-costRows[3].amount),
  }
}

function ownerLedger(
  source: ILedgerSource,
  interestRatePercent: number,
): ILedger {
  const costRows: ILedgerRow[] = [
    {
      label: "Hausgeld and running costs",
      amount: -roundCents(source.totalHausgeldMonthly),
    },
    ...loanRows(source, interestRatePercent),
  ]
  const total = sumRows(costRows)
  return {
    rows: [...costRows, { label: "Per month", amount: total, kind: "total" }],
    beforeTax: total,
    total,
    ownerCost: roundCents(-total),
    repayment: roundCents(-costRows[2].amount),
  }
}

/** Build the monthly ledger for investors or owner-occupiers. */
export function buildLedger(
  source: ILedgerSource,
  interestRatePercent: number,
  isOwnerOccupier: boolean,
): ILedger {
  return isOwnerOccupier
    ? ownerLedger(source, interestRatePercent)
    : investorLedger(source, interestRatePercent)
}
