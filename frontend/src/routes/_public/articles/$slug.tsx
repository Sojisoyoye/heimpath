/**
 * Article Detail Page
 * Displays full article with TOC, rating, and related content
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { seoMeta } from "@/common/seo"
import { ArticleDetail } from "@/components/Articles"
import { articleQueryOptions, useArticle } from "@/hooks/queries"
import { i18next } from "@/i18n"
import type { ArticleDetail as ArticleDetailType } from "@/models/article"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/articles/$slug")({
  component: ArticleDetailPage,
  // Swallow fetch errors (e.g. 404 on a bad/stale slug) instead of letting
  // them throw and bounce anonymous visitors to the generic root error page
  // — the component below already renders a friendly in-page error state
  // via `useArticle`'s `error` field.
  loader: ({ context, params }) =>
    context.queryClient
      .ensureQueryData(articleQueryOptions(params.slug))
      .catch(() => undefined),
  head: ({ loaderData, params }) =>
    seoMeta({
      title: loaderData
        ? i18next.t("learn:articles.detail.metaTitle", {
            title: loaderData.title,
          })
        : i18next.t("learn:articles.detail.metaTitleFallback"),
      description: loaderData?.metaDescription || loaderData?.excerpt,
      path: `/articles/${params.slug}`,
      image: "articles",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Article detail page. */
function ArticleDetailPage() {
  const { t } = useTranslation("learn")
  const { slug } = Route.useParams()

  const { data: article, isLoading, error } = useArticle(slug)

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {t("articles.detail.loadErrorTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("articles.detail.loadErrorBody")}
          </p>
        </div>
      </div>
    )
  }

  if (isLoading || !article) {
    return <ArticleDetail article={{} as ArticleDetailType} isLoading />
  }

  return <ArticleDetail article={article} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default ArticleDetailPage
