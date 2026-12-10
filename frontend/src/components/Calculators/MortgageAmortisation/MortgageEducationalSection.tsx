/**
 * Mortgage Educational Section
 * German mortgage terms explained as plain reading sections: ink headings
 * and body text, no tinted boxes.
 */

import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import {
  CalculatorList,
  CalculatorSection,
  CalculatorSubheading,
} from "../common/CalculatorLayout"

/******************************************************************************
                              Components
******************************************************************************/

/** One explained term: heading and paragraphs. */
function Term(props: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <div className="space-y-2">
      <CalculatorSubheading>{props.title}</CalculatorSubheading>
      <div className="space-y-2 text-sm leading-relaxed">{props.children}</div>
    </div>
  )
}

function MortgageEducationalSection() {
  return (
    <CalculatorSection
      title="Understanding German mortgages"
      description="Key terms and concepts for Baufinanzierung"
      data-testid="mortgage-explainer"
    >
      <div className="space-y-6">
        <Term title="Sollzins vs. Effektivzins">
          <p>
            <strong>Sollzins</strong> (nominal interest rate) is the pure
            interest your bank charges on the loan. This is what our calculator
            uses.
          </p>
          <p>
            <strong>Effektivzins</strong> (effective annual rate) includes all
            fees and costs, making it higher than Sollzins. By law, banks must
            disclose both. Use Effektivzins to compare offers.
          </p>
        </Term>

        <Term title="Anfangstilgung (initial repayment rate)">
          <p>
            The starting annual repayment percentage. In a German annuity
            mortgage, your monthly payment stays constant, but the
            interest/principal split changes over time — as the balance
            decreases, more of your payment goes toward principal.
          </p>
          <p>
            A 1% Anfangstilgung means a slow payoff (40+ years). Advisors
            commonly recommend at least 2-3% for a reasonable term.
          </p>
        </Term>

        <Term title="Zinsbindung and Anschlussfinanzierung">
          <p>
            <strong>Zinsbindung</strong> is the fixed-rate period — typically 5,
            10, 15, or 20 years. During this period, your interest rate cannot
            change regardless of market conditions.
          </p>
          <p>
            When the Zinsbindung expires, you need{" "}
            <strong>Anschlussfinanzierung</strong> (follow-up financing) for the
            remaining balance. This can be a new deal with your current bank
            (Prolongation) or a switch to a different lender (Umschuldung).
          </p>
          <p>
            After 10 years, borrowers have the legal right to terminate the loan
            (§489 BGB) with 6 months' notice, regardless of the Zinsbindung
            length.
          </p>
        </Term>

        <Term title="Sondertilgung (special repayment)">
          <p>
            German mortgage contracts can allow annual special repayments of
            5-10% of the initial loan amount without penalty. This is a powerful
            way to reduce total interest and shorten the loan term.
          </p>
          <p>
            Negotiate Sondertilgung rights when signing your contract — they may
            slightly increase your interest rate but can save significantly over
            the full term.
          </p>
        </Term>

        <Term title="Beleihungsauslauf (loan-to-value ratio)">
          <p>
            German banks calculate LTV based on the{" "}
            <strong>Beleihungswert</strong> (lending value), which is typically
            10-20% below market value. An LTV below 60% usually secures the
            lowest interest rates.
          </p>
          <CalculatorList
            items={[
              "Below 60%: lowest rates, simplest approval",
              "60-80%: standard rates, normal conditions",
              "Above 80%: higher rates, stricter requirements",
              "100%+ financing: rare, requires a high income",
            ]}
          />
        </Term>

        <AssumptionsNote>
          Based on simplified German mortgage formulas. Actual mortgage offers
          depend on your credit profile, employment status, property type, and
          current market conditions. Effektivzins, bank fees, and insurance
          costs are not included. Offers from different banks can vary
          significantly.
        </AssumptionsNote>
      </div>
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageEducationalSection }
