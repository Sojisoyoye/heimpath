/**
 * Cross-Border Tax Guide Data
 * Static curated tax data for 10 countries with DBA treaty info. The rules,
 * notes and labels are in taxGuide.json, keyed by country code.
 */

import type {
  CountryCode,
  ICountryTaxData,
  IDbaInfo,
  IResidentComparison,
  ITaxRate,
} from "./types"

/******************************************************************************
                              Constants
******************************************************************************/

// Non-residents pay income tax at the progressive rates on German rental
// income and taxable gains, plus Soli where it applies (see
// TaxEducationalSection). There is no flat rate for individuals.
const PROGRESSIVE_RENTAL_RATE: ITaxRate = {
  rate: null,
  note: "progressiveRental",
}

const PROGRESSIVE_CG_RATE: ITaxRate = {
  rate: null,
  note: "progressiveCapitalGains",
}

const STANDARD_DIVIDENDS: ITaxRate = { rate: 0.26375 }

const DBA_DIVIDENDS_15: ITaxRate = { rate: 0.15, note: "dbaArticle10" }

const DBA_DIVIDENDS_10: ITaxRate = { rate: 0.1, note: "dbaArticle10" }

/** Forms every non-resident landlord files (keys under `filing.forms`). */
export const FILING_FORMS = [
  { key: "est1c", formName: "ESt 1 C" },
  { key: "anlageV", formName: "Anlage V" },
  { key: "anlageAus", formName: "Anlage AUS" },
] as const

/** Deductible expenses (keys under `expenses.items`). */
export const DEDUCTIBLE_EXPENSES = [
  { key: "afa", availableToNonResidents: true },
  { key: "mortgageInterest", availableToNonResidents: true },
  { key: "management", availableToNonResidents: true },
  { key: "maintenance", availableToNonResidents: true },
  { key: "travel", availableToNonResidents: true },
  { key: "insurance", availableToNonResidents: true },
  { key: "professionalFees", availableToNonResidents: true },
  { key: "personalAllowance", availableToNonResidents: false },
  { key: "splitting", availableToNonResidents: false },
  { key: "specialExpenses", availableToNonResidents: false },
] as const

/** Key deadlines (keys under `deadlines.items`). */
export const DEADLINE_KEYS = [
  "taxYear",
  "filingSelf",
  "filingAdviser",
  "prepayments",
] as const

/******************************************************************************
                              Builder
******************************************************************************/

interface ICountryInput {
  code: CountryCode
  name: string
  flag: string
  dba: IDbaInfo
  dbaReducedDividends: ITaxRate | null
}

function buildCountry(input: ICountryInput): ICountryTaxData {
  return {
    code: input.code,
    name: input.name,
    flag: input.flag,
    dba: input.dba,
    withholding: {
      rentalIncome: PROGRESSIVE_RENTAL_RATE,
      capitalGains: PROGRESSIVE_CG_RATE,
      dividends: STANDARD_DIVIDENDS,
      dbaReducedDividends: input.dbaReducedDividends,
    },
  }
}

/******************************************************************************
                              Country Data
******************************************************************************/

export const COUNTRY_TAX_DATA: ICountryTaxData[] = [
  buildCountry({
    code: "GB",
    name: "United Kingdom",
    flag: "\u{1F1EC}\u{1F1E7}",
    dba: { hasTreaty: true, treatyYear: 2010, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "US",
    name: "United States",
    flag: "\u{1F1FA}\u{1F1F8}",
    dba: { hasTreaty: true, treatyYear: 1989, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "FR",
    name: "France",
    flag: "\u{1F1EB}\u{1F1F7}",
    dba: { hasTreaty: true, treatyYear: 1959, reliefMethod: "exemption" },
    dbaReducedDividends: { rate: 0.15, note: "dbaArticle9" },
  }),
  buildCountry({
    code: "NL",
    name: "Netherlands",
    flag: "\u{1F1F3}\u{1F1F1}",
    dba: { hasTreaty: true, treatyYear: 2012, reliefMethod: "exemption" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "TR",
    name: "Turkey",
    flag: "\u{1F1F9}\u{1F1F7}",
    dba: { hasTreaty: true, treatyYear: 2011, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "PL",
    name: "Poland",
    flag: "\u{1F1F5}\u{1F1F1}",
    dba: { hasTreaty: true, treatyYear: 2003, reliefMethod: "exemption" },
    dbaReducedDividends: { rate: 0.05, note: "dbaArticle10Company" },
  }),
  buildCountry({
    code: "IT",
    name: "Italy",
    flag: "\u{1F1EE}\u{1F1F9}",
    dba: { hasTreaty: true, treatyYear: 1989, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "CN",
    name: "China",
    flag: "\u{1F1E8}\u{1F1F3}",
    dba: { hasTreaty: true, treatyYear: 2014, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_10,
  }),
  buildCountry({
    code: "RU",
    name: "Russia",
    flag: "\u{1F1F7}\u{1F1FA}",
    dba: { hasTreaty: true, treatyYear: 1996, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_15,
  }),
  buildCountry({
    code: "IN",
    name: "India",
    flag: "\u{1F1EE}\u{1F1F3}",
    dba: { hasTreaty: true, treatyYear: 1995, reliefMethod: "credit" },
    dbaReducedDividends: DBA_DIVIDENDS_10,
  }),
]

/******************************************************************************
                              Resident vs Non-Resident Comparison
******************************************************************************/

export const RESIDENT_VS_NON_RESIDENT: IResidentComparison[] = [
  { aspect: "filingForm", favored: "neutral" },
  { aspect: "taxRate", favored: "neutral" },
  { aspect: "basicAllowance", favored: "resident" },
  { aspect: "depreciation", favored: "neutral" },
  { aspect: "mortgageInterest", favored: "neutral" },
  { aspect: "lossOffset", favored: "resident" },
  { aspect: "gainsShort", favored: "neutral" },
  { aspect: "gainsLong", favored: "neutral" },
]
