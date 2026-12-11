/**
 * Mortgage Guide Page
 * Educational guide for German mortgage eligibility by residency status
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { Calculator, Check, Landmark, ListOrdered, Users } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"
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
import AffordabilityCalculator from "@/components/MortgageGuide/AffordabilityCalculator"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/mortgage-guide")({
  component: MortgageGuidePage,
  beforeLoad: requireFeature("mortgageGuide"),
  head: () =>
    seoMeta({
      title: i18next.t("guides:mortgageGuide.metaTitle"),
      description: i18next.t("guides:mortgageGuide.metaDescription"),
      path: "/mortgage-guide",
      image: "mortgage-guide",
    }),
})

/******************************************************************************
                              Types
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

/******************************************************************************
                              Functions
******************************************************************************/

function scrollToCalculator() {
  document
    .getElementById("affordability-calculator")
    ?.scrollIntoView({ behavior: "smooth" })
}

/******************************************************************************
                              Components
******************************************************************************/

interface IResidencyCardProps {
  profile: IResidencyProfile
}

function ResidencyCard({ profile }: Readonly<IResidencyCardProps>) {
  const { t } = useTranslation("guides")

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
            <p className="text-sm text-muted-foreground">
              {t("mortgageGuide.maxLtv")}
            </p>
            <p className="font-medium">{profile.ltv}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">
              {t("mortgageGuide.downPayment")}
            </p>
            <p className="font-medium">{profile.downPayment}</p>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">
              {t("mortgageGuide.bankAccess")}
            </p>
            <p className="font-medium">{profile.bankAccess}</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">{profile.notes}</p>

        <div className="mt-auto space-y-2">
          <p className="text-sm font-medium">
            {t("mortgageGuide.requiredDocuments")}
          </p>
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
  const { t } = useTranslation("guides")

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Calculator aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">
              {t("mortgageGuide.ctas.calculatorTitle")}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("mortgageGuide.ctas.calculatorBody")}
          </p>
          <Button
            size="sm"
            className="mt-auto w-fit"
            onClick={scrollToCalculator}
          >
            {t("mortgageGuide.ctas.calculatorButton")}
          </Button>
        </CardContent>
      </Card>

      <HypofriendCtaCard
        title={t("mortgageGuide.ctas.preApprovalTitle")}
        icon={Landmark}
      />

      <RentVsBuyCtaCard
        title={t("mortgageGuide.ctas.rentVsBuyTitle")}
        body={t("mortgageGuide.ctas.rentVsBuyBody")}
      />
    </section>
  )
}

/** Default component. German mortgage guide for foreign buyers. */
function MortgageGuidePage() {
  const { t } = useTranslation("guides")
  const profiles: IResidencyProfile[] = t("mortgageGuide.profiles", {
    returnObjects: true,
  })
  const steps: IProcessStep[] = t("mortgageGuide.steps", {
    returnObjects: true,
  })

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: t("mortgageGuide.breadcrumb") }]} />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("mortgageGuide.title")}</h1>
        <p className="text-lg text-muted-foreground">
          <Trans
            t={t}
            i18nKey="mortgageGuide.intro"
            components={{
              guideLink: (
                <Link
                  to="/bank-account-guide"
                  className="text-primary hover:underline"
                />
              ),
            }}
          />
        </p>
      </header>

      <LegalDisclaimer variant="financial" />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Users className="h-5 w-5 text-primary" aria-hidden />
          {t("mortgageGuide.eligibilityHeading")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {profiles.map((profile) => (
            <ResidencyCard key={profile.label} profile={profile} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <ListOrdered className="h-5 w-5 text-primary" aria-hidden />
          {t("mortgageGuide.processHeading")}
        </h2>
        <ProcessStepList steps={steps} />
      </section>

      <section id="affordability-calculator" className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Calculator className="h-5 w-5 text-primary" aria-hidden />
          {t("mortgageGuide.calculatorHeading")}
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
