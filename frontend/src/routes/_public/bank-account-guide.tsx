/**
 * Bank Account Guide Page
 * How to open a German bank account as a non-resident or foreign buyer
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import {
  BarChart2,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  ListOrdered,
} from "lucide-react"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { requireFeature } from "@/common/utils/featureGuard"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/bank-account-guide")({
  component: BankAccountGuidePage,
  beforeLoad: requireFeature("bankAccountGuide"),
  head: () => ({
    ...seoMeta({
      title:
        "German Bank Account for Non-Residents & Foreign Buyers - HeimPath",
      description:
        "How to open a German bank account as a foreign buyer or non-resident. Compare N26, DKB, Deutsche Bank and Commerzbank, required documents, and step-by-step process.",
      path: "/bank-account-guide",
      image: "bank-account-guide",
    }),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

interface IBankProfile {
  name: string
  badge: string
  accepts: string
  accountFee: string
  timeToOpen: string
  englishSupport: string
  process: string
  notes: string
}

const BANK_PROFILES: IBankProfile[] = [
  {
    name: "N26",
    badge: "EU only",
    accepts: "EU / EEA residents",
    accountFee: "€0 – €16.90/mo",
    timeToOpen: "5–10 min (VideoIdent)",
    englishSupport: "Full English app",
    process: "100% online — VideoIdent via smartphone",
    notes:
      "Suits EU residents. No branch visits. Free tier available. Non-EU applicants and non-residents are not accepted.",
  },
  {
    name: "DKB (Deutsche Kreditbank)",
    badge: "EU residents only",
    accepts: "EU residents with Anmeldung",
    accountFee: "€0 (free)",
    timeToOpen: "1–3 business days",
    englishSupport: "German only",
    process: "Online application + PostIdent at a post office",
    notes:
      "Free current account with Visa card. Requires a registered German address (Anmeldung). Good for EU residents already in Germany.",
  },
  {
    name: "Deutsche Bank",
    badge: "Non-EU accepted",
    accepts: "EU and non-EU, residents and non-residents",
    accountFee: "€5.90 – €12.90/mo",
    timeToOpen: "1–2 weeks (branch appointment)",
    englishSupport: "English available in major cities",
    process: "Branch appointment required for non-residents",
    notes:
      "One of the few major banks accepting non-residents. Appointment required. Processing for non-EU non-residents can take 2–4 weeks due to KYC checks.",
  },
  {
    name: "Commerzbank",
    badge: "Non-EU accepted",
    accepts: "EU and non-EU, residents and non-residents",
    accountFee: "€0 – €12.90/mo",
    timeToOpen: "1–2 weeks (branch appointment)",
    englishSupport: "English available in major cities",
    process: "Branch appointment; online possible for EU residents",
    notes:
      "Wide branch network across Germany. Free tier available for salary accounts. Non-residents should book an appointment in advance and bring full documentation.",
  },
]

interface IDocumentRequirement {
  citizenshipType: string
  badge: string
  documents: string[]
}

const DOCUMENT_REQUIREMENTS: IDocumentRequirement[] = [
  {
    citizenshipType: "EU / EEA citizen",
    badge: "Easiest",
    documents: [
      "Valid EU/EEA passport or national ID",
      "German address (Anmeldebestätigung) — for DKB, Volksbank, etc.",
      "Tax ID (Steueridentifikationsnummer) — optional but speeds up process",
    ],
  },
  {
    citizenshipType: "Non-EU resident in Germany",
    badge: "Moderate",
    documents: [
      "Passport",
      "Valid Aufenthaltstitel (residence permit)",
      "Anmeldebestätigung (registered address certificate)",
      "German tax ID (Steueridentifikationsnummer)",
      "Proof of income or employment contract",
    ],
  },
  {
    citizenshipType: "Non-EU non-resident (foreign buyer)",
    badge: "Requires planning",
    documents: [
      "Passport (certified copy may be required)",
      "German tax ID (Steueridentifikationsnummer) — apply via Finanzamt",
      "Proof of purpose: purchase agreement, notary correspondence",
      "Last 3 months' bank statements from home country",
      "Proof of income (payslips or tax returns)",
      "Home country address proof",
    ],
  },
]

const PROCESS_STEPS = [
  {
    step: 1,
    title: "Get your German tax ID",
    duration: "2–6 weeks",
    description:
      "Apply at your local Finanzamt (tax office) or, for non-residents, via the Bundeszentralamt für Steuern. Banks usually ask for the Steueridentifikationsnummer, and it is also needed for property ownership.",
  },
  {
    step: 2,
    title: "Choose a bank and apply",
    duration: "1 day",
    description:
      "EU residents: apply online at N26 or DKB — VideoIdent or PostIdent verification takes minutes. Non-EU or non-residents: book a branch appointment at Deutsche Bank or Commerzbank. Allow 2–4 weeks lead time.",
  },
  {
    step: 3,
    title: "Complete identity verification",
    duration: "1–3 days",
    description:
      "VideoIdent: video call with a verification agent via your smartphone. PostIdent: visit any Deutsche Post branch with your documents. Branch: in-person appointment. Non-residents typically need PostIdent or branch.",
  },
  {
    step: 4,
    title: "Receive your IBAN and card",
    duration: "5–14 business days",
    description:
      "Once verified, your IBAN arrives by post or email. The debit/credit card follows within 7–10 business days. You can share your IBAN with your notary and mortgage lender immediately upon receipt.",
  },
]

/******************************************************************************
                              Components
******************************************************************************/

interface IBankCardProps {
  bank: IBankProfile
}

function BankCard({ bank }: Readonly<IBankCardProps>) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-lg font-semibold">{bank.name}</CardTitle>
          <Badge variant="outline" className="shrink-0">
            {bank.badge}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Accepts</p>
            <p className="font-medium">{bank.accepts}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Account fee</p>
            <p className="font-medium">{bank.accountFee}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Time to open</p>
            <p className="font-medium">{bank.timeToOpen}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">English support</p>
            <p className="font-medium">{bank.englishSupport}</p>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">Process</p>
            <p className="font-medium">{bank.process}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{bank.notes}</p>
      </CardContent>
    </Card>
  )
}

interface IDocumentCardProps {
  requirement: IDocumentRequirement
}

function DocumentCard({ requirement }: Readonly<IDocumentCardProps>) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-lg font-semibold">
            {requirement.citizenshipType}
          </CardTitle>
          <Badge variant="outline" className="shrink-0">
            {requirement.badge}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-2">
          {requirement.documents.map((doc) => (
            <li key={doc} className="flex items-start gap-2 text-sm">
              <Check
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              />
              <span className="text-muted-foreground">{doc}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

/** CTA cards linking to related guides and tools. */
function BankAccountGuideCtas() {
  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Landmark aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">
              Mortgage guide for foreign buyers
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Understand mortgage eligibility, LTV limits, and required documents
            based on your residency status.
          </p>
          <Button asChild size="sm" className="mt-auto w-fit">
            <Link to="/mortgage-guide">View mortgage guide</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <ExternalLink aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">Pre-qualify for a mortgage</p>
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
                Still deciding whether to buy or rent?
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              Compare the true long-term cost of buying versus renting —
              including closing costs, equity, and investment opportunity cost.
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

/** Default component. German bank account guide for foreign buyers. */
function BankAccountGuidePage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: "Bank account guide" }]} />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>
          German bank account for foreign buyers
        </h1>
        <p className="text-lg text-muted-foreground">
          A German IBAN is required to receive mortgage disbursements, pay
          notary fees, and set up property-related direct debits. This guide
          explains which banks accept non-residents and how to open an account
          before your purchase.
        </p>
      </header>

      <LegalDisclaimer variant="financial" />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Clock className="h-5 w-5 text-primary" aria-hidden />
          Start early — allow 4–8 weeks
        </h2>
        <p className="text-muted-foreground">
          Non-EU non-residents should begin the bank account process as soon as
          they decide to buy. Banks require a German tax ID (2–6 weeks to
          obtain) and KYC checks add further time. Running this in parallel with
          your property search avoids delays at the notary appointment.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Landmark className="h-5 w-5 text-primary" aria-hidden />
          Bank comparison
        </h2>
        <p className="text-muted-foreground">
          German banks usually require a registered address (Anmeldung). The
          four banks below differ in who they accept, so check the
          &quot;Accepts&quot; line first.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {BANK_PROFILES.map((bank) => (
            <BankCard key={bank.name} bank={bank} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <FileText className="h-5 w-5 text-primary" aria-hidden />
          Required documents
        </h2>
        <div className="grid gap-4">
          {DOCUMENT_REQUIREMENTS.map((req) => (
            <DocumentCard key={req.citizenshipType} requirement={req} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <ListOrdered className="h-5 w-5 text-primary" aria-hidden />
          Opening process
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

      <BankAccountGuideCtas />
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default BankAccountGuidePage
