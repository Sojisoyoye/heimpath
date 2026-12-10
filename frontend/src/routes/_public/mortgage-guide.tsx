/**
 * Mortgage Guide Page
 * Educational guide for German mortgage eligibility by residency status
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import {
  BarChart2,
  Calculator,
  Check,
  ExternalLink,
  Landmark,
  ListOrdered,
  Users,
} from "lucide-react"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { requireFeature } from "@/common/utils/featureGuard"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import AffordabilityCalculator from "@/components/MortgageGuide/AffordabilityCalculator"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/mortgage-guide")({
  component: MortgageGuidePage,
  beforeLoad: requireFeature("mortgageGuide"),
  head: () =>
    seoMeta({
      title: "Mortgage Guide for Foreign Buyers - HeimPath",
      description:
        "German mortgage eligibility by residency status: typical loan-to-value, down payment, required documents and the application process for foreign buyers.",
      path: "/mortgage-guide",
      image: "mortgage-guide",
    }),
})

/******************************************************************************
                              Constants
******************************************************************************/

interface IResidencyProfile {
  label: string
  badge: string
  ltv: string
  downPayment: string
  bankAccess: string
  notes: string
  documents: string[]
}

const RESIDENCY_PROFILES: IResidencyProfile[] = [
  {
    label: "German citizen",
    badge: "Full access",
    ltv: "Up to 100% (typically 80–90%)",
    downPayment: "10–20%",
    bankAccess: "All German banks",
    notes:
      "Full Schufa scoring applies. Access to the lowest rates and highest LTV ratios. Buyers with low Schufa scores still face restrictions.",
    documents: [
      "Personalausweis or passport",
      "Schufa Bonitätsauskunft",
      "Last 3 months' payslips",
      "Last 2 years' tax assessments",
      "3 months' bank statements",
      "Employment contract",
    ],
  },
  {
    label: "EU / EEA citizen",
    badge: "Good access",
    ltv: "70–80%",
    downPayment: "20–30%",
    bankAccess: "Major banks with Anmeldung",
    notes:
      "Must have German Anmeldung (registered residence) and stable German employment. Foreign income accepted with additional documentation.",
    documents: [
      "EU/EEA passport",
      "Anmeldebestätigung (residence registration)",
      "Last 3 months' payslips",
      "Employment contract (permanent preferred)",
      "Schufa or equivalent credit report",
      "3 months' bank statements",
    ],
  },
  {
    label: "Non-EU resident in Germany",
    badge: "Limited access",
    ltv: "60–70%",
    downPayment: "30–40%",
    bankAccess: "Specialist lenders",
    notes:
      "Niederlassungserlaubnis (permanent residence) or at least 2 years on a stable Aufenthaltstitel required. Some banks exclude certain nationalities. Longer processing times typical.",
    documents: [
      "Passport",
      "Valid Aufenthaltstitel (5+ years preferred, or Niederlassungserlaubnis)",
      "Anmeldebestätigung",
      "Last 3 months' payslips",
      "Employment contract (min. 2 years remaining)",
      "Schufa or credit report",
      "3 months' bank statements",
      "Last 2 years' tax assessments",
    ],
  },
  {
    label: "Non-resident (foreign buyer)",
    badge: "Restricted access",
    ltv: "50–60%",
    downPayment: "40–50%",
    bankAccess: "A few specialist banks",
    notes:
      "Limited options. Berlin Hyp, DZ Bank, and some Volksbank branches work with non-residents. A German tax ID (Steueridentifikationsnummer) is required. Expect higher interest rates and more stringent income documentation.",
    documents: [
      "Passport",
      "German tax ID (Steueridentifikationsnummer)",
      "Last 3 years' tax returns (home country)",
      "Proof of foreign income (payslips or business accounts)",
      "3 months' bank statements",
      "Independent property valuation report (Gutachten)",
      "Proof of existing assets / equity",
    ],
  },
]

const PROCESS_STEPS = [
  {
    step: 1,
    title: "Pre-qualification",
    duration: "1–2 weeks",
    description:
      "Gather documents, obtain Schufa report, and get an initial mortgage pre-qualification from a broker or bank. This gives you a realistic budget before you start searching.",
  },
  {
    step: 2,
    title: "Formal application",
    duration: "4–8 weeks",
    description:
      "Submit full documentation to the lender. Bank orders a property valuation (Beleihungswertermittlung). Binding mortgage offer (Darlehensangebot) issued after approval.",
  },
  {
    step: 3,
    title: "Notarisation & drawdown",
    duration: "2–4 weeks",
    description:
      "Purchase contract signed at a notary (Notar). Mortgage drawdown triggered on the Fälligkeitsdatum — typically 2–6 weeks after notarisation. Land register (Grundbuch) update follows.",
  },
]

/******************************************************************************
                              Components
******************************************************************************/

interface IResidencyCardProps {
  profile: IResidencyProfile
}

function ResidencyCard({ profile }: Readonly<IResidencyCardProps>) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-lg font-semibold">
            {profile.label}
          </CardTitle>
          <Badge variant="outline" className="shrink-0">
            {profile.badge}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Max LTV</p>
            <p className="font-medium">{profile.ltv}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Down payment</p>
            <p className="font-medium">{profile.downPayment}</p>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">Bank access</p>
            <p className="font-medium">{profile.bankAccess}</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">{profile.notes}</p>

        <div className="mt-auto space-y-2">
          <p className="text-sm font-medium">Required documents</p>
          <ul className="space-y-2">
            {profile.documents.map((doc) => (
              <li key={doc} className="flex items-start gap-2 text-sm">
                <Check
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                />
                <span className="text-muted-foreground">{doc}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}

/** CTA cards linking to the affordability calculator and Hypofriend pre-approval. */
function MortgageGuideCtas() {
  function scrollToCalculator() {
    document
      .getElementById("affordability-calculator")
      ?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Calculator aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">
              Calculate your affordability
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Enter your income and savings to get a personalised estimate of the
            maximum property price and monthly payment.
          </p>
          <Button
            size="sm"
            className="mt-auto w-fit"
            onClick={scrollToCalculator}
          >
            Try the calculator
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Landmark aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">Get a binding pre-approval</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Hypofriend specialises in German mortgages for international buyers
            and provides binding pre-approvals online.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-auto w-fit">
            <a
              href="https://www.hypofriend.de"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="mr-1.5 h-4 w-4" />
              Visit Hypofriend
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="sm:col-span-2">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <BarChart2 aria-hidden="true" className="h-5 w-5 text-primary" />
              <p className="text-lg font-semibold">
                Still unsure? Run a rent vs. buy comparison
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              Compare the true long-term cost of buying versus renting —
              accounting for equity, closing costs, and what your down payment
              could earn if invested instead.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-fit shrink-0"
          >
            <Link to="/tools/rent-vs-buy-calculator">
              Rent vs. buy calculator
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  )
}

/** Default component. German mortgage guide for foreign buyers. */
function MortgageGuidePage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: "Mortgage guide" }]} />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>
          German mortgage guide for foreign buyers
        </h1>
        <p className="text-lg text-muted-foreground">
          Understand mortgage eligibility, required documents, and the
          application process based on your residency status. You'll also need a
          German bank account before mortgage disbursement —{" "}
          <Link
            to="/bank-account-guide"
            className="text-primary hover:underline"
          >
            see the bank account guide
          </Link>
          .
        </p>
      </header>

      <LegalDisclaimer variant="financial" />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Users className="h-5 w-5 text-primary" aria-hidden />
          Eligibility by residency status
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {RESIDENCY_PROFILES.map((profile) => (
            <ResidencyCard key={profile.label} profile={profile} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <ListOrdered className="h-5 w-5 text-primary" aria-hidden />
          Typical mortgage process
        </h2>
        <ul className="space-y-2">
          {PROCESS_STEPS.map((s) => (
            <li key={s.step}>
              <span className="font-medium">
                {s.step}. {s.title} ({s.duration}):
              </span>{" "}
              <span className="text-muted-foreground">{s.description}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="affordability-calculator" className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Calculator className="h-5 w-5 text-primary" aria-hidden />
          Affordability calculator
        </h2>
        <AffordabilityCalculator />
      </section>

      <MortgageGuideCtas />
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default MortgageGuidePage
