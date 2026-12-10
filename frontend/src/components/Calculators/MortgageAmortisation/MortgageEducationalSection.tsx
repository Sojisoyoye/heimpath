/**
 * Mortgage Educational Section
 * German mortgage terms explained as plain reading sections: ink headings
 * and body text, no tinted boxes.
 */

import { Trans, useTranslation } from "react-i18next"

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

/** Terms with their paragraphs, in reading order. */
const TERMS = [
  {
    title: "mortgage.education.sollzins.title",
    paragraphs: [
      "mortgage.education.sollzins.p1",
      "mortgage.education.sollzins.p2",
    ],
  },
  {
    title: "mortgage.education.anfangstilgung.title",
    paragraphs: [
      "mortgage.education.anfangstilgung.p1",
      "mortgage.education.anfangstilgung.p2",
    ],
  },
  {
    title: "mortgage.education.zinsbindung.title",
    paragraphs: [
      "mortgage.education.zinsbindung.p1",
      "mortgage.education.zinsbindung.p2",
      "mortgage.education.zinsbindung.p3",
    ],
  },
  {
    title: "mortgage.education.sondertilgung.title",
    paragraphs: [
      "mortgage.education.sondertilgung.p1",
      "mortgage.education.sondertilgung.p2",
    ],
  },
] as const

/** LTV bands listed under the Beleihungsauslauf term. */
const LTV_BANDS = ["low", "standard", "high", "full"] as const

/** Bold German terms inside the paragraphs. */
const RICH_COMPONENTS = { strong: <strong /> }

function MortgageEducationalSection() {
  const { t } = useTranslation("calculators")

  return (
    <CalculatorSection
      title={t("mortgage.education.title")}
      description={t("mortgage.education.description")}
      data-testid="mortgage-explainer"
    >
      <div className="space-y-6">
        {TERMS.map((term) => (
          <Term key={term.title} title={t(term.title)}>
            {term.paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <Trans t={t} i18nKey={paragraph} components={RICH_COMPONENTS} />
              </p>
            ))}
          </Term>
        ))}

        <Term title={t("mortgage.education.ltv.title")}>
          <p>
            <Trans
              t={t}
              i18nKey="mortgage.education.ltv.p1"
              components={RICH_COMPONENTS}
            />
          </p>
          <CalculatorList
            items={LTV_BANDS.map((band) => t(`mortgage.education.ltv.${band}`))}
          />
        </Term>

        <AssumptionsNote>{t("mortgage.education.assumptions")}</AssumptionsNote>
      </div>
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageEducationalSection }
