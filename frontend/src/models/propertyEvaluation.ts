/**
 * Property Evaluation domain models
 * TypeScript interfaces for property evaluation records and calculator state
 */

export interface PropertyInfoInputs {
  address: string
  /** German state code (e.g. "BE") — drives transfer tax and market checks */
  stateCode?: string
  squareMeters: number
  purchasePrice: number
  brokerFeePercent: number
  notaryFeePercent: number
  landRegistryFeePercent: number
  transferTaxPercent: number
}

export interface RentInputs {
  rentPerSqm: number
  parkingRent: number
  depreciationRatePercent: number
  buildingSharePercent: number
  costIncreasePercent: number
  rentIncreasePercent: number
  valueIncreasePercent: number
  equityInterestPercent: number
  marginalTaxRatePercent: number
  personalTaxableIncome: number
  renovationYear: number
  renovationCost: number
  startYear: number
  analysisYears: number
}

export interface OperatingCostsInputs {
  hausgeldAllocable: number
  propertyTaxMonthly: number
  hausgeldNonAllocable: number
  reservesPortion: number
}

export interface FinancingInputs {
  loanPercent: number
  interestRatePercent: number
  repaymentRatePercent: number
  includeAcquisitionCosts: boolean
}

export interface AnnualCashflowRow {
  year: number
  coldRent: number
  managementAnnual: number
  operationalCf: number
  loanBalanceStart: number
  interest: number
  repayment: number
  loanBalanceEnd: number
  financingCf: number
  netCfPretax: number
  renovationDeduction: number
  earningsBeforeTax: number
  taxEffectMarginal: number
  netCfAfterTax: number
  taxableIncomeAdjusted: number
  incomeTaxAdjusted: number
  actualTaxSaving: number
  propertyValue: number
  equityBuildupAccumulated: number
  equityContribution: number
}

export interface EvaluationResults {
  // Property Purchase
  pricePerM2: number
  brokerFeeAmount: number
  notaryFeeAmount: number
  landRegistryFeeAmount: number
  propertyTransferTaxAmount: number
  totalClosingCosts: number
  totalClosingCostsPct: number
  totalInvestment: number

  // Rent
  apartmentColdRentMonthly: number
  totalColdRentMonthly: number
  allocableCostsMonthly: number
  warmRentMonthly: number

  // Management Costs
  nonAllocableCostsMonthly: number
  totalHausgeldMonthly: number
  nonAllocableAsPctOfColdRent: number

  // Depreciation
  afaBasis: number
  annualAfa: number
  monthlyAfaDisplay: number

  // Financing
  loanAmount: number
  equity: number
  annualDebtService: number
  monthlyDebtService: number
  monthlyInterestYr1: number
  monthlyRepaymentYr1: number

  // Rental Yield
  netColdRentAnnual: number
  grossRentalYield: number
  factorColdRentVsPrice: number

  // Monthly Cashflow
  monthlyCashflowPretax: number
  monthlyTaxablePropertyIncome: number
  monthlyTaxBenefit: number
  monthlyCashflowAfterTax: number

  // Tax Context
  personalTaxableIncome: number
  baseIncomeTax: number
  avgTaxRateDisplay: number
  personalMarginalTaxRate: number

  // Annual Cashflow Table
  annualRows: AnnualCashflowRow[]

  // Summary KPIs
  totalOperationalCf: number
  totalFinancingCf: number
  totalNetCfBeforeTax: number
  totalNetCfAfterTax: number
  /** totalNetCfAfterTax without the assumed exit sale */
  totalOperatingCfAfterTax: number
  /** Assumed sale in the final year: property value minus remaining loan */
  exitNetSaleProceeds: number
  totalEquityInvested: number
  finalEquityKpi: number

  // Rule-based warnings, most severe first
  redFlags: RedFlag[]

  // Free vs. pass (task #312). Without a pass the API returns only the free
  // part: multi-year fields are zero and only the top red flag is included.
  // Optional: stored results from before #312 do not have them.
  fullReport?: boolean
  hiddenRedFlags?: number
}

/** Facts extracted from a pasted listing or exposé PDF (all optional). */
export interface ListingExtraction {
  address?: string | null
  postcode?: string | null
  city?: string | null
  stateCode?: string | null
  livingSpaceSqm?: number | null
  rooms?: number | null
  purchasePriceEur?: number | null
  coldRentMonthlyEur?: number | null
  hausgeldMonthlyEur?: number | null
  hausgeldAllocableEur?: number | null
  hausgeldNonAllocableEur?: number | null
  reservesMonthlyEur?: number | null
  brokerFeePercent?: number | null
  yearBuilt?: number | null
  energyClass?: string | null
  isLeasehold?: boolean | null
  isRented?: boolean | null
  listingId?: string | null
  agentName?: string | null
  /** AI notes about the listing, written in `language`. */
  notes: string[]
  language?: "en" | "de"
}

export type RedFlagSeverity = "high" | "warning" | "info"

export interface RedFlag {
  code: string
  severity: RedFlagSeverity
  title: string
  detail: string
  ask: string
  /** The figures in `detail`, unformatted (missing on older saved results). */
  values?: Record<string, number>
}

export interface PropertyEvaluationState {
  propertyInfo: PropertyInfoInputs
  rent: RentInputs
  operatingCosts: OperatingCostsInputs
  financing: FinancingInputs
}

export interface PropertyEvaluationRecord {
  id: string
  name?: string
  shareId?: string
  journeyStepId?: string
  purchasePrice: number
  squareMeters: number
  stateCode?: string
  cashflowAfterTax: number
  grossRentalYield: number
  returnOnEquity: number
  isPositiveCashflow: boolean
  inputs: PropertyEvaluationState
  results: EvaluationResults
  createdAt: string
}

/**
 * Public view of a shared evaluation: property-level figures only (no ids,
 * address, tax inputs, after-tax figures or yearly table).
 */
export interface PropertyEvaluationPublic {
  name?: string | null
  createdAt: string
  squareMeters: number
  purchasePrice: number
  pricePerM2: number
  totalClosingCosts: number
  totalInvestment: number
  totalColdRentMonthly: number
  warmRentMonthly: number
  totalHausgeldMonthly: number
  nonAllocableCostsMonthly: number
  loanPercent: number
  interestRatePercent: number
  monthlyDebtService: number
  /** Fraction, e.g. 0.048 */
  grossRentalYield: number
  factorColdRentVsPrice: number
  monthlyCashflowPretax: number
}

export interface PropertyEvaluationSummary {
  id: string
  name?: string
  shareId?: string
  address?: string | null
  purchasePrice: number
  squareMeters?: number
  stateCode?: string | null
  cashflowAfterTax: number
  grossRentalYield: number
  isPositiveCashflow: boolean
  /** Cash you need: equity incl. purchase costs; null if not computable */
  cashNeeded?: number | null
  /** Red-flag counts; without the pass they cover the top flag only.
   * Null when the row's figures can't be computed. */
  redFlagsHigh?: number | null
  redFlagsTotal?: number | null
  /** Flags only the pass shows (0 with the pass) */
  redFlagsHidden?: number | null
  createdAt: string
}

export interface PropertyEvaluationInput {
  name?: string
  journeyStepId?: string
  inputs: PropertyEvaluationState
}
