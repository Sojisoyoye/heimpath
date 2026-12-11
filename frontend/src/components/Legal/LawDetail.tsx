/**
 * Law Detail Component
 * Full law view with court rulings, state variations, and related laws
 */

import {
  BookOpen,
  Calendar,
  FileText,
  Gavel,
  Languages,
  Link2,
  MapPin,
  Scale,
  Users,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { cn } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
import { LeadGenBanner } from "@/components/Auth"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { LawDetail as LawDetailType } from "@/models/legal"
import { BookmarkButton } from "./BookmarkButton"
import { LawCard } from "./LawCard"

interface IProps {
  law: LawDetailType
  isLoading?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Loading skeleton for law detail. */
function LawDetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-center gap-4">
        <Skeleton className="h-10 w-10" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  )
}

/** Court rulings section. */
function CourtRulingsSection(props: {
  rulings: LawDetailType["courtRulings"]
}) {
  const { rulings } = props
  const { t } = useTranslation("learn")

  if (rulings.length === 0) {
    return <p className="text-muted-foreground">{t("laws.detail.noRulings")}</p>
  }

  return (
    <div className="divide-y">
      {rulings.map((ruling) => (
        <section key={ruling.id} className="space-y-3 py-6 first:pt-0">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Gavel className="h-5 w-5 text-primary" aria-hidden />
              {ruling.courtName}
            </h3>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{ruling.caseNumber}</span>
              <span>•</span>
              <span>{formatDate(ruling.rulingDate)}</span>
            </p>
          </div>
          <div className="space-y-3 text-muted-foreground">
            <p>{ruling.summary}</p>
            <p>
              <span className="font-medium text-foreground">
                {t("laws.detail.significance")}
              </span>{" "}
              {ruling.significance}
            </p>
          </div>
        </section>
      ))}
    </div>
  )
}

/** State variations section. */
function StateVariationsSection(props: {
  variations: LawDetailType["stateVariations"]
}) {
  const { variations } = props
  const { t } = useTranslation("learn")

  if (variations.length === 0) {
    return <p className="text-muted-foreground">{t("laws.detail.uniform")}</p>
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {variations.map((variation) => {
        const state = GERMAN_STATES.find((s) => s.code === variation.stateCode)

        return (
          <Card key={variation.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <MapPin className="h-5 w-5 text-primary" aria-hidden />
                {state?.name || variation.stateName}
              </CardTitle>
              {variation.effectiveDate && (
                <CardDescription className="flex items-center gap-1 text-sm">
                  <Calendar className="h-4 w-4" aria-hidden />
                  {t("laws.detail.effective", {
                    date: formatDate(variation.effectiveDate),
                  })}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {variation.variationDescription}
              </p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/** Implications section for different parties. */
function ImplicationsSection(props: { law: LawDetailType }) {
  const { law } = props
  const { t } = useTranslation("learn")

  const implications = [
    { label: t("laws.detail.parties.buyers"), text: law.buyerImplications },
    { label: t("laws.detail.parties.sellers"), text: law.sellerImplications },
    {
      label: t("laws.detail.parties.landlords"),
      text: law.landlordImplications,
    },
    { label: t("laws.detail.parties.tenants"), text: law.tenantImplications },
  ].filter((item) => item.text)

  if (implications.length === 0) {
    return null
  }

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">
        <Users className="h-5 w-5 text-primary" aria-hidden />
        {t("laws.detail.whoAffects")}
      </h2>
      <ul className="space-y-2">
        {implications.map(({ label, text }) => (
          <li key={label}>
            <span className="font-medium">{label}:</span>{" "}
            <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Default component. Full law detail view. */
function LawDetail(props: IProps) {
  const { law, isLoading = false, className } = props
  const { t } = useTranslation("learn")

  if (isLoading) {
    return <LawDetailSkeleton />
  }

  const categoryLabel = t(`laws.categories.${law.category}`, {
    defaultValue: law.category,
  })

  return (
    <article className={cn("mx-auto max-w-4xl space-y-8", className)}>
      <LearnBreadcrumb
        items={[
          { label: t("breadcrumb.laws"), to: "/laws" },
          { label: categoryLabel },
          { label: law.titleEn },
        ]}
      />

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          {/* Long German compounds hyphenate instead of pushing the button out */}
          <h1 className={cn(PAGE_TITLE_CLASS, "min-w-0 hyphens-auto")}>
            {law.titleEn}
          </h1>
          <BookmarkButton
            lawId={law.id}
            isBookmarked={law.isBookmarked ?? false}
            variant="outline"
            size="default"
            showLabel
            className="shrink-0"
          />
        </div>
        {/* In German the heading can be the official title itself */}
        {law.titleDe !== law.titleEn && (
          <p className="text-lg text-muted-foreground">{law.titleDe}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="outline">{law.citation}</Badge>
          <Badge variant="outline">{categoryLabel}</Badge>
          {law.lastAmended && (
            <span>
              {t("laws.detail.lastAmended", {
                date: formatDate(law.lastAmended),
              })}
            </span>
          )}
        </div>
      </header>

      {/* Lead-gen CTA for anonymous visitors */}
      <LeadGenBanner message={t("laws.detail.leadGen")} />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Scale className="h-5 w-5 text-primary" aria-hidden />
          {t("laws.detail.summary")}
        </h2>
        <div className="space-y-3 text-muted-foreground">
          <p className="font-medium text-foreground">{law.oneLineSummary}</p>
          <p>{law.shortSummary}</p>
        </div>
      </section>

      <LegalDisclaimer variant="legal" layout="compact" />

      {/* Main content tabs */}
      <Tabs defaultValue="explanation" className="space-y-6">
        <TabsList>
          <TabsTrigger value="explanation">
            {t("laws.detail.tabs.explanation")}
          </TabsTrigger>
          <TabsTrigger value="example">
            {t("laws.detail.tabs.example")}
          </TabsTrigger>
          <TabsTrigger value="rulings">
            {t("laws.detail.tabs.rulings", {
              total: law.courtRulings.length,
            })}
          </TabsTrigger>
          <TabsTrigger value="states">
            {t("laws.detail.tabs.states", {
              total: law.stateVariations.length,
            })}
          </TabsTrigger>
          {law.originalTextDe && (
            <TabsTrigger value="original">
              {t("laws.detail.tabs.original")}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="explanation" className="space-y-8">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-2xl font-semibold">
              <BookOpen className="h-5 w-5 text-primary" aria-hidden />
              {t("laws.detail.detailedExplanation")}
            </h2>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {law.detailedExplanation}
            </p>
          </section>

          <ImplicationsSection law={law} />
        </TabsContent>

        <TabsContent value="example">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-2xl font-semibold">
              <FileText className="h-5 w-5 text-primary" aria-hidden />
              {t("laws.detail.realWorldExample")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("laws.detail.realWorldExampleHint")}
            </p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {law.realWorldExample}
            </p>
          </section>
        </TabsContent>

        <TabsContent value="rulings">
          <CourtRulingsSection rulings={law.courtRulings} />
        </TabsContent>

        <TabsContent value="states">
          <StateVariationsSection variations={law.stateVariations} />
        </TabsContent>

        {law.originalTextDe && (
          <TabsContent value="original">
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-2xl font-semibold">
                <Languages className="h-5 w-5 text-primary" aria-hidden />
                {t("laws.detail.originalText")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("laws.detail.originalTextHint")}
              </p>
              <div className="whitespace-pre-wrap rounded-lg bg-muted p-4 font-mono text-sm">
                {law.originalTextDe}
              </div>
            </section>
          </TabsContent>
        )}
      </Tabs>

      {/* Related laws */}
      {law.relatedLaws.length > 0 && (
        <section className="space-y-3 border-t pt-8">
          <h2 className="flex items-center gap-2 text-2xl font-semibold">
            <Link2 className="h-5 w-5 text-primary" aria-hidden />
            {t("laws.detail.relatedLaws")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {law.relatedLaws.map((relatedLaw) => (
              <LawCard key={relatedLaw.id} law={relatedLaw} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LawDetail }
