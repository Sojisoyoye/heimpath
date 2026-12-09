/**
 * Assessment result types shared by the result building blocks.
 */

export interface IAssessmentScores {
  employmentScore: number
  incomeRatioScore: number
  downPaymentScore: number
  schufaScore: number
  residencyScore: number
  yearsBonusScore: number
}

export interface ILoanEstimates {
  maxLoanEstimate: number
  recommendedDownPaymentPercent: number
  expectedRateMin: number
  expectedRateMax: number
  ltvRatio: number
}
