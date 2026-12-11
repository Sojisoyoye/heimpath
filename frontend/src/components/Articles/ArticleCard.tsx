/**
 * Article Card Component
 * Displays an article summary as a nav card
 */

import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { NavCard } from "@/components/Common/NavCard"
import { getNumberLocale } from "@/i18n"
import type { ArticleSummary } from "@/models/article"

interface IProps {
  article: ArticleSummary
  showCategory?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** View counts below this are noise, not a signal. */
const MIN_VIEWS_SHOWN = 100

/******************************************************************************
                              Functions
******************************************************************************/

/** "8 min read · 1,234 views" */
function articleMeta(article: ArticleSummary, t: TFunction<"learn">): string {
  const parts = [t("articles.minRead", { minutes: article.readingTimeMinutes })]
  if (article.viewCount > MIN_VIEWS_SHOWN) {
    parts.push(
      t("articles.views", {
        views: article.viewCount.toLocaleString(getNumberLocale()),
      }),
    )
  }
  return parts.join(" · ")
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Article summary card. */
function ArticleCard(props: Readonly<IProps>) {
  const { article, showCategory = true, className } = props
  const { t } = useTranslation("learn")
  const tags = [
    ...(showCategory
      ? [{ label: t(`articles.categories.${article.category}`) }]
      : []),
    { label: t(`articles.difficulty.${article.difficultyLevel}`) },
  ]

  return (
    <NavCard
      title={article.title}
      to="/articles/$slug"
      params={{ slug: article.slug }}
      meta={articleMeta(article, t)}
      description={article.excerpt}
      tags={tags}
      className={className}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ArticleCard, MIN_VIEWS_SHOWN }
