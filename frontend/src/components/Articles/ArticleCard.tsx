/**
 * Article Card Component
 * Displays an article summary as a nav card
 */

import { NavCard } from "@/components/Common/NavCard"
import type {
  ArticleCategory,
  ArticleSummary,
  DifficultyLevel,
} from "@/models/article"

interface IProps {
  article: ArticleSummary
  showCategory?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CATEGORY_LABELS: Record<ArticleCategory, string> = {
  buying_process: "Buying process",
  costs_and_taxes: "Costs and taxes",
  regulations: "Regulations",
  common_pitfalls: "Common pitfalls",
}

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
}

/** View counts below this are noise, not a signal. */
const MIN_VIEWS_SHOWN = 10

/******************************************************************************
                              Functions
******************************************************************************/

/** "8 min read · 1,234 views" */
function articleMeta(article: ArticleSummary): string {
  const parts = [`${article.readingTimeMinutes} min read`]
  if (article.viewCount > MIN_VIEWS_SHOWN) {
    parts.push(`${article.viewCount.toLocaleString("en-GB")} views`)
  }
  return parts.join(" · ")
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Article summary card. */
function ArticleCard(props: Readonly<IProps>) {
  const { article, showCategory = true, className } = props
  const tags = [
    ...(showCategory ? [{ label: CATEGORY_LABELS[article.category] }] : []),
    { label: DIFFICULTY_LABELS[article.difficultyLevel] },
  ]

  return (
    <NavCard
      title={article.title}
      to="/articles/$slug"
      params={{ slug: article.slug }}
      meta={articleMeta(article)}
      description={article.excerpt}
      tags={tags}
      className={className}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ArticleCard, CATEGORY_LABELS, DIFFICULTY_LABELS }
