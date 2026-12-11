/**
 * Cross-Border Tax Guide Types
 * Structure of the country tax data. All copy lives in taxGuide.json.
 */

/** Countries with a tax profile (keys under `countries` in taxGuide.json). */
export type CountryCode =
  | "GB"
  | "US"
  | "FR"
  | "NL"
  | "TR"
  | "PL"
  | "IT"
  | "CN"
  | "RU"
  | "IN"

export interface IDbaInfo {
  hasTreaty: boolean
  treatyYear: number | null
  reliefMethod: "exemption" | "credit" | "mixed" | null
}

/** Notes under a rate (keys under `withholding.notes` in taxGuide.json). */
export type TaxRateNote =
  | "progressiveRental"
  | "progressiveCapitalGains"
  | "dbaArticle9"
  | "dbaArticle10"
  | "dbaArticle10Company"

export interface ITaxRate {
  /** Null when there is no single rate (progressive income tax). */
  rate: number | null
  note?: TaxRateNote
}

export interface IWithholdingRates {
  rentalIncome: ITaxRate
  capitalGains: ITaxRate
  dividends: ITaxRate
  dbaReducedDividends: ITaxRate | null
}

export interface ICountryTaxData {
  code: CountryCode
  /** English name; other languages use Intl.DisplayNames. */
  name: string
  flag: string
  dba: IDbaInfo
  withholding: IWithholdingRates
}

/** Rows of the resident comparison (keys under `residents.rows`). */
export type ResidentAspect =
  | "filingForm"
  | "taxRate"
  | "basicAllowance"
  | "depreciation"
  | "mortgageInterest"
  | "lossOffset"
  | "gainsShort"
  | "gainsLong"

export interface IResidentComparison {
  aspect: ResidentAspect
  favored: "resident" | "non-resident" | "neutral"
}
