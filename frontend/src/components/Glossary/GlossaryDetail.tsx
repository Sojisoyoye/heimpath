/**
 * Glossary Detail Component
 * Full glossary term view with definition, example, and related terms
 */

import { AlertTriangle, HelpCircle, Lightbulb } from "lucide-react"
import { useTranslation } from "react-i18next"
import { buildDefinedTermJsonLd } from "@/common/structuredData"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { cn } from "@/common/utils"
import { LeadGenBanner } from "@/components/Auth"
import { JsonLd } from "@/components/Common/JsonLd"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { Skeleton } from "@/components/ui/skeleton"
import type {
  GlossaryDeepDive,
  GlossaryTermDetail as GlossaryTermDetailType,
} from "@/models/glossary"
import { englishEquivalent, GlossaryCard } from "./GlossaryCard"

interface IProps {
  term?: GlossaryTermDetailType
  isLoading?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Loading skeleton for glossary detail. */
function GlossaryDetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  )
}

/** Example usage: a small muted label above an italic sentence. */
function ExampleUsage(props: Readonly<{ text: string }>) {
  const { text } = props
  const { t } = useTranslation("learn")

  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-muted-foreground">
        {t("glossary.detail.exampleUsage")}
      </p>
      <p className="italic">{text}</p>
    </div>
  )
}

/** Long-form deep dive: worked example, risks and questions to ask. */
function DeepDive(props: Readonly<{ deepDive: GlossaryDeepDive }>) {
  const { deepDive } = props
  const { t } = useTranslation("learn")

  return (
    <section className="space-y-6" data-testid="glossary-deep-dive">
      <h2 className="text-2xl font-semibold">
        {t("glossary.detail.deepDive")}
      </h2>

      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Lightbulb className="h-5 w-5 text-primary" aria-hidden />
          {t("glossary.detail.example")}
        </h3>
        <p className="text-muted-foreground">{deepDive.example}</p>
      </div>

      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <AlertTriangle className="h-5 w-5 text-primary" aria-hidden />
          {t("glossary.detail.risks")}
        </h3>
        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          {deepDive.risks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <HelpCircle className="h-5 w-5 text-primary" aria-hidden />
          {t("glossary.detail.questions")}
        </h3>
        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          {deepDive.questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Default component. Full glossary term detail view. */
function GlossaryDetail(props: Readonly<IProps>) {
  const { term, isLoading, className } = props
  const { t, i18n } = useTranslation("learn")

  if (isLoading || !term) {
    return <GlossaryDetailSkeleton />
  }
  const englishTerm = englishEquivalent(term.termEn, i18n.language)

  return (
    <article className={cn("mx-auto max-w-4xl space-y-8", className)}>
      <JsonLd
        data={buildDefinedTermJsonLd({
          name: term.termDe,
          alternateName: term.termEn,
          description: term.definitionShort,
          path: `/glossary/${term.slug}`,
        })}
      />

      <LearnBreadcrumb
        items={[
          { label: t("breadcrumb.glossary"), to: "/glossary" },
          { label: term.termDe },
        ]}
      />

      <header className="space-y-3">
        {/* Long compounds (Vorfälligkeitsentschädigung) wrap on phones. */}
        <h1 className={cn(PAGE_TITLE_CLASS, "hyphens-auto break-words")}>
          {term.termDe}
        </h1>
        {englishTerm && (
          <p className="text-lg text-muted-foreground">{englishTerm}</p>
        )}
        <p className="text-sm text-muted-foreground">
          {t(`glossary.categories.${term.category}`)}
        </p>
      </header>

      <section className="space-y-3">
        <div className="space-y-3 text-muted-foreground">
          <p className="font-medium text-foreground">{term.definitionShort}</p>
          {term.definitionLong.split("\n\n").map((paragraph) => (
            <p key={paragraph.slice(0, 50)}>{paragraph}</p>
          ))}
        </div>
        {term.exampleUsage && <ExampleUsage text={term.exampleUsage} />}
      </section>

      {/* Deep dive for key terms */}
      {term.deepDive && <DeepDive deepDive={term.deepDive} />}

      {/* Lead-gen CTA for anonymous visitors */}
      <LeadGenBanner message={t("glossary.detail.leadGen")} />

      {/* Related terms */}
      {term.relatedTerms.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">
            {t("glossary.detail.relatedTerms")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {term.relatedTerms.map((related) => (
              <GlossaryCard key={related.id} term={related} />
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

export { GlossaryDetail }
