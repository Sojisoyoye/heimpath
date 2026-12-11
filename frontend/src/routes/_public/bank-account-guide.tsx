/**
 * Bank Account Guide Page
 * How to open a German bank account as a non-resident or foreign buyer
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import {
  Check,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  ListOrdered,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { requireFeature } from "@/common/utils/featureGuard"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  HypofriendCtaCard,
  RentVsBuyCtaCard,
} from "@/components/Guides/GuideCtas"
import {
  type IProcessStep,
  ProcessStepList,
} from "@/components/Guides/ProcessStepList"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/bank-account-guide")({
  component: BankAccountGuidePage,
  beforeLoad: requireFeature("bankAccountGuide"),
  head: () => ({
    ...seoMeta({
      title: i18next.t("guides:bankGuide.metaTitle"),
      description: i18next.t("guides:bankGuide.metaDescription"),
      path: "/bank-account-guide",
      image: "bank-account-guide",
    }),
  }),
})

/******************************************************************************
                              Types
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

interface IDocumentRequirement {
  citizenshipType: string
  badge: string
  documents: string[]
}

/** Fact rows on a bank card, in order. */
const BANK_FACTS = [
  "accepts",
  "accountFee",
  "timeToOpen",
  "englishSupport",
] as const

/******************************************************************************
                              Components
******************************************************************************/

interface IBankCardProps {
  bank: IBankProfile
}

function BankCard({ bank }: Readonly<IBankCardProps>) {
  const { t } = useTranslation("guides")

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
          {BANK_FACTS.map((fact) => (
            <div key={fact}>
              <p className="text-sm text-muted-foreground">
                {t(`bankGuide.${fact}`)}
              </p>
              <p className="font-medium">{bank[fact]}</p>
            </div>
          ))}
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">
              {t("bankGuide.process")}
            </p>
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
  const { t } = useTranslation("guides")

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Landmark aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">
              {t("bankGuide.ctas.mortgageGuideTitle")}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("bankGuide.ctas.mortgageGuideBody")}
          </p>
          <Button asChild size="sm" className="mt-auto w-fit">
            <Link to="/mortgage-guide">
              {t("bankGuide.ctas.mortgageGuideButton")}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <HypofriendCtaCard
        title={t("bankGuide.ctas.preQualifyTitle")}
        icon={ExternalLink}
      />

      <RentVsBuyCtaCard
        title={t("bankGuide.ctas.rentVsBuyTitle")}
        body={t("bankGuide.ctas.rentVsBuyBody")}
      />
    </section>
  )
}

/** Default component. German bank account guide for foreign buyers. */
function BankAccountGuidePage() {
  const { t } = useTranslation("guides")
  const banks: IBankProfile[] = t("bankGuide.banks", { returnObjects: true })
  const requirements: IDocumentRequirement[] = t("bankGuide.requirements", {
    returnObjects: true,
  })
  const steps: IProcessStep[] = t("bankGuide.steps", { returnObjects: true })

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: t("bankGuide.breadcrumb") }]} />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("bankGuide.title")}</h1>
        <p className="text-lg text-muted-foreground">{t("bankGuide.intro")}</p>
      </header>

      <LegalDisclaimer variant="financial" />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Clock className="h-5 w-5 text-primary" aria-hidden />
          {t("bankGuide.startEarlyHeading")}
        </h2>
        <p className="text-muted-foreground">{t("bankGuide.startEarlyBody")}</p>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Landmark className="h-5 w-5 text-primary" aria-hidden />
          {t("bankGuide.comparisonHeading")}
        </h2>
        <p className="text-muted-foreground">{t("bankGuide.comparisonBody")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {banks.map((bank) => (
            <BankCard key={bank.name} bank={bank} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <FileText className="h-5 w-5 text-primary" aria-hidden />
          {t("bankGuide.documentsHeading")}
        </h2>
        <div className="grid gap-4">
          {requirements.map((req) => (
            <DocumentCard key={req.citizenshipType} requirement={req} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <ListOrdered className="h-5 w-5 text-primary" aria-hidden />
          {t("bankGuide.processHeading")}
        </h2>
        <ProcessStepList steps={steps} />
      </section>

      <BankAccountGuideCtas />
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default BankAccountGuidePage
