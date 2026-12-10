/**
 * Buying Costs Guide Step Content
 * Overview of German property purchase costs and budgeting guidance
 */

import { Euro, PiggyBank, Receipt, Scale } from "lucide-react"

import type { JourneyStep } from "@/models/journey"
import { GuidanceCard } from "./GuidanceCard"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function BuyingCostsGuide(_props: Readonly<IProps>) {
  return (
    <div className="space-y-4">
      <GuidanceCard
        title="What you pay on top of the price"
        description="German property purchases carry significant mandatory costs on top of the asking price."
        items={[
          {
            icon: Receipt,
            label: "Grunderwerbsteuer (transfer tax)",
            detail:
              "Ranges from 3.5% to 6.5% of the purchase price depending on the federal state (Bundesland). Due about a month after the tax office's notice (Grunderwerbsteuerbescheid) and paid before the Grundbuch entry: the tax office then issues the Unbedenklichkeitsbescheinigung the land registry needs.",
          },
          {
            icon: Scale,
            label: "Notar und Grundbuch (notary and land registry)",
            detail:
              "Typically 1.5–2% of the purchase price. Covers notary fees for the Kaufvertrag and the Grundbuch entry registration.",
          },
          {
            icon: Euro,
            label: "Maklerprovision (agent commission)",
            detail:
              "Since 2020 the buyer pays at most the same share as the seller (§656c BGB); usually up to 3.57% incl. VAT.",
          },
        ]}
        tip="Budget about 6–12% of the purchase price for total Kaufnebenkosten (ancillary purchase costs, incl. agent commission if any) in addition to the property price."
      />
      <GuidanceCard
        title="Plan your full budget"
        description="Account for all costs before committing to a purchase."
        items={[
          {
            icon: PiggyBank,
            label: "Equity you need",
            detail:
              "German banks typically require 20–30% equity. The Kaufnebenkosten must usually be covered entirely from equity — they cannot be financed.",
          },
        ]}
        ctaLabel="Open the cost calculator"
        ctaHref="/calculators"
        ctaSearch={{ tab: "costs" }}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BuyingCostsGuide }
