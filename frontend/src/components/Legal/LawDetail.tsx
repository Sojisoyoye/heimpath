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
import { GERMAN_STATES, LAW_CATEGORIES } from "@/common/constants"
import { cn } from "@/common/utils"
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

  if (rulings.length === 0) {
    return (
      <p className="text-muted-foreground">
        No court rulings recorded for this law.
      </p>
    )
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
              <span>
                {new Date(ruling.rulingDate).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </p>
          </div>
          <div className="space-y-3 text-muted-foreground">
            <p>{ruling.summary}</p>
            <p>
              <span className="font-medium text-foreground">Significance:</span>{" "}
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

  if (variations.length === 0) {
    return (
      <p className="text-muted-foreground">
        This law applies uniformly across all German states.
      </p>
    )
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
                  Effective:{" "}
                  {new Date(variation.effectiveDate).toLocaleDateString()}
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

  const implications = [
    { label: "Buyers", text: law.buyerImplications },
    { label: "Sellers", text: law.sellerImplications },
    { label: "Landlords", text: law.landlordImplications },
    { label: "Tenants", text: law.tenantImplications },
  ].filter((item) => item.text)

  if (implications.length === 0) {
    return null
  }

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">
        <Users className="h-5 w-5 text-primary" aria-hidden />
        Who this affects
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

  if (isLoading) {
    return <LawDetailSkeleton />
  }

  const categoryLabel =
    LAW_CATEGORIES.find((c) => c.key === law.category)?.label || law.category

  return (
    <article className={cn("mx-auto max-w-4xl space-y-8", className)}>
      <LearnBreadcrumb
        items={[
          { label: "Laws", to: "/laws" },
          { label: categoryLabel },
          { label: law.titleEn },
        ]}
      />

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">{law.titleEn}</h1>
          <BookmarkButton
            lawId={law.id}
            isBookmarked={law.isBookmarked ?? false}
            variant="outline"
            size="default"
            showLabel
          />
        </div>
        <p className="text-lg text-muted-foreground">{law.titleDe}</p>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="outline">{law.citation}</Badge>
          <Badge variant="outline">{categoryLabel}</Badge>
          {law.lastAmended && (
            <span>
              Last amended: {new Date(law.lastAmended).toLocaleDateString()}
            </span>
          )}
        </div>
      </header>

      {/* Lead-gen CTA for anonymous visitors */}
      <LeadGenBanner message="Create an account to bookmark laws and customize your feed." />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Scale className="h-5 w-5 text-primary" aria-hidden />
          Summary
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
          <TabsTrigger value="explanation">Explanation</TabsTrigger>
          <TabsTrigger value="example">Real-World Example</TabsTrigger>
          <TabsTrigger value="rulings">
            Court Rulings ({law.courtRulings.length})
          </TabsTrigger>
          <TabsTrigger value="states">
            State Variations ({law.stateVariations.length})
          </TabsTrigger>
          {law.originalTextDe && (
            <TabsTrigger value="original">Original Text</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="explanation" className="space-y-8">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-2xl font-semibold">
              <BookOpen className="h-5 w-5 text-primary" aria-hidden />
              Detailed explanation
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
              Real-world example
            </h2>
            <p className="text-sm text-muted-foreground">
              How this law applies in practice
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
                Original German text
              </h2>
              <p className="text-sm text-muted-foreground">
                Original law text in German (Originaltext)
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
            Related laws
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
