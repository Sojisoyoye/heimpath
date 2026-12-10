/**
 * Glossary Term Detail Page
 * Displays full glossary term with definition, example, and related terms
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { seoMeta } from "@/common/seo"
import { GlossaryDetail } from "@/components/Glossary"
import { glossaryTermQueryOptions, useGlossaryTerm } from "@/hooks/queries"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/glossary/$slug")({
  component: GlossaryTermPage,
  // Swallow fetch errors (e.g. 404 on a bad/stale slug) instead of letting
  // them throw and bounce anonymous visitors to the generic root error page
  // — the component below already renders a friendly in-page error state
  // via `useGlossaryTerm`'s `error` field.
  loader: ({ context, params }) =>
    context.queryClient
      .ensureQueryData(glossaryTermQueryOptions(params.slug))
      .catch(() => undefined),
  head: ({ loaderData, params }) =>
    seoMeta({
      title: loaderData
        ? i18next.t("learn:glossary.detail.metaTitle", {
            termEn: loaderData.termEn,
            termDe: loaderData.termDe,
          })
        : i18next.t("learn:glossary.detail.metaTitleFallback"),
      description: loaderData?.definitionShort,
      path: `/glossary/${params.slug}`,
      image: "glossary",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary term detail page. */
function GlossaryTermPage() {
  const { t } = useTranslation("learn")
  const { slug } = Route.useParams()

  const { data: term, isLoading, error } = useGlossaryTerm(slug)

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {t("glossary.detail.notFoundTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("glossary.detail.notFoundBody")}
          </p>
        </div>
      </div>
    )
  }

  if (isLoading || !term) {
    return <GlossaryDetail isLoading />
  }

  return <GlossaryDetail term={term} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default GlossaryTermPage
