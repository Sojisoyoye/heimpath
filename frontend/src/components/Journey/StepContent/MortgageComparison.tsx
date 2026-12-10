/**
 * Mortgage Comparison Step Content
 * Guidance for comparing mortgage offers from multiple lenders
 */

import {
  ArrowDownUp,
  Calculator,
  CalendarClock,
  FileSearch,
  Repeat2,
} from "lucide-react"

import type { JourneyStep } from "@/models/journey"
import { GuidanceCard } from "./GuidanceCard"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageComparison(_props: Readonly<IProps>) {
  return (
    <GuidanceCard
      title="Compare mortgage offers"
      description="Once you have offers from multiple lenders, compare them carefully before committing. The lowest headline rate does not always mean the lowest total cost."
      items={[
        {
          icon: Calculator,
          label: "Effektivzins: the fair way to compare",
          detail:
            "Always compare the Effektivzins (APRC), not the Sollzins. The APRC includes all mandatory fees and gives a true cost-per-year figure. German banks must disclose it by law.",
        },
        {
          icon: CalendarClock,
          label: "Zinsbindungsfrist (fixed-rate period)",
          detail:
            "German mortgages typically fix the rate for 5–20 years. Longer fixes (15–20 yrs) provide stability but cost more. Shorter periods (10 yrs) work if you expect rates to fall or plan to sell.",
        },
        {
          icon: ArrowDownUp,
          label: "Tilgungsrate (repayment rate)",
          detail:
            "The minimum is often 1%, but 2–3% is recommended. Higher initial repayment means less total interest and faster equity build-up — use the amortisation calculator to model this.",
        },
        {
          icon: Repeat2,
          label: "Sondertilgung and Anschlussfinanzierung",
          detail:
            "Check: annual overpayment allowance (target 5–10%), costs to exit early, and whether the bank offers a follow-on rate (Anschlussfinanzierung) for when the fixed period ends.",
        },
        {
          icon: FileSearch,
          label: "ESIS: the European standard information sheet",
          detail:
            "Every lender must provide a standardised ESIS document. Request it from all lenders and use it for a like-for-like comparison before signing any offer.",
        },
      ]}
      tip="Run the Mortgage Amortisation Calculator with each offer's rate and repayment to see the exact total cost over time. Small differences compound significantly over 20+ years."
      ctaLabel="Open the amortisation calculator"
      ctaHref="/calculators"
      ctaSearch={{ tab: "mortgage" }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageComparison }
