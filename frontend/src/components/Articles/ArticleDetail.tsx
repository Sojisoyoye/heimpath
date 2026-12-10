/**
 * Article Detail Component
 * Full article view with TOC, rating, sharing, and related content
 */

import { Link } from "@tanstack/react-router"
import {
  Check,
  Clock,
  Copy,
  Eye,
  Lightbulb,
  Linkedin,
  ThumbsDown,
  ThumbsUp,
  Twitter,
} from "lucide-react"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { cn } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
import { LeadGenBanner } from "@/components/Auth"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useRateArticle } from "@/hooks/mutations"
import useRequireAuth from "@/hooks/useRequireAuth"
import { getNumberLocale } from "@/i18n"
import type { ArticleDetail as ArticleDetailType } from "@/models/article"
import { ArticleCard, MIN_VIEWS_SHOWN } from "./ArticleCard"

interface IProps {
  article: ArticleDetailType
  isLoading?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

interface TocItem {
  id: string
  text: string
  level: number
}

/******************************************************************************
                              Components
******************************************************************************/

/** Loading skeleton for article detail. */
function ArticleDetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Skeleton className="h-8 w-3/4" />
      <div className="flex gap-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-20" />
      </div>
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

/** Table of contents sidebar. */
function TableOfContents(props: { items: TocItem[] }) {
  const { items } = props
  const { t } = useTranslation("learn")

  if (items.length === 0) return null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">
          {t("articles.detail.toc")}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <nav className="space-y-1">
          {items.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={cn(
                "block text-sm text-muted-foreground hover:text-foreground transition-colors",
                item.level === 2 && "pl-0",
                item.level === 3 && "pl-4",
              )}
            >
              {item.text}
            </a>
          ))}
        </nav>
      </CardContent>
    </Card>
  )
}

/** Key takeaways list. */
function KeyTakeaways(props: { takeaways: string[] }) {
  const { takeaways } = props
  const { t } = useTranslation("learn")

  if (takeaways.length === 0) return null

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">
        <Lightbulb className="h-5 w-5 text-primary" aria-hidden />
        {t("articles.detail.keyTakeaways")}
      </h2>
      <ul className="space-y-2">
        {takeaways.map((takeaway) => (
          <li key={takeaway} className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="text-muted-foreground">{takeaway}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Rating widget (thumbs up/down). Anonymous visitors (this widget can
 * render on the now-public article detail page) are prompted to log in
 * instead of firing an authenticated mutation that would 401. */
function RatingWidget(props: {
  slug: string
  helpfulCount: number
  notHelpfulCount: number
  userRating: boolean | null
}) {
  const { slug, helpfulCount, notHelpfulCount, userRating } = props
  const { t } = useTranslation("learn")
  const rateArticle = useRateArticle()
  const { requireAuth } = useRequireAuth()

  const handleRate = (isHelpful: boolean) => {
    if (!requireAuth(t("articles.detail.rateLogin"))) return

    rateArticle.mutate({ slug, isHelpful })
  }

  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-sm font-medium text-center mb-3">
          {t("articles.detail.helpful")}
        </p>
        <div className="flex items-center justify-center gap-4">
          <Button
            variant={userRating === true ? "default" : "outline"}
            size="sm"
            onClick={() => handleRate(true)}
            disabled={rateArticle.isPending}
            className="gap-2"
          >
            <ThumbsUp className="h-4 w-4" />
            {t("articles.detail.yes", { n: helpfulCount })}
          </Button>
          <Button
            variant={userRating === false ? "default" : "outline"}
            size="sm"
            onClick={() => handleRate(false)}
            disabled={rateArticle.isPending}
            className="gap-2"
          >
            <ThumbsDown className="h-4 w-4" />
            {t("articles.detail.no", { n: notHelpfulCount })}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/** Social share buttons. */
function ShareButtons(props: { title: string; slug: string }) {
  const { title, slug } = props
  const { t } = useTranslation("learn")
  const [copied, setCopied] = useState(false)

  const articleUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/articles/${slug}`
      : ""

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(articleUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(articleUrl)}`
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(articleUrl)}`

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">
        {t("articles.detail.share")}
      </span>
      <Button variant="outline" size="icon" className="h-8 w-8" asChild>
        <a href={twitterUrl} target="_blank" rel="noopener noreferrer">
          <Twitter className="h-4 w-4" />
        </a>
      </Button>
      <Button variant="outline" size="icon" className="h-8 w-8" asChild>
        <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">
          <Linkedin className="h-4 w-4" />
        </a>
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={handleCopyLink}
      >
        {copied ? (
          <Check className="h-4 w-4 text-primary" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </Button>
    </div>
  )
}

/** Default component. Full article detail view. */
function ArticleDetail(props: IProps) {
  const { article, isLoading, className } = props
  const { t } = useTranslation("learn")

  // Parse headings from markdown content for TOC
  const tocItems = useMemo<TocItem[]>(() => {
    if (!article.content) return []
    const headingRegex = /^(#{2,3})\s+(.+)$/gm
    const items: TocItem[] = []
    let match = headingRegex.exec(article.content)
    while (match !== null) {
      const level = match[1].length
      const text = match[2]
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
      items.push({ id, text, level })
      match = headingRegex.exec(article.content)
    }
    return items
  }, [article.content])

  if (isLoading) {
    return <ArticleDetailSkeleton />
  }

  const formattedDate = formatDate(article.createdAt)

  return (
    <article className={cn("mx-auto max-w-4xl space-y-8", className)}>
      <LearnBreadcrumb
        items={[
          { label: t("breadcrumb.articles"), to: "/articles" },
          { label: article.title },
        ]}
      />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{article.title}</h1>
        {article.excerpt && (
          <p className="text-lg text-muted-foreground">{article.excerpt}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <Badge variant="outline">
            {t(`articles.categories.${article.category}`)}
          </Badge>
          <Badge variant="outline">
            {t(`articles.difficulty.${article.difficultyLevel}`)}
          </Badge>
          <span>
            {t("articles.detail.byAuthor", { author: article.authorName })}
          </span>
          <span>{formattedDate}</span>
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" aria-hidden />
            {t("articles.minRead", { minutes: article.readingTimeMinutes })}
          </span>
          {article.viewCount > MIN_VIEWS_SHOWN && (
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" aria-hidden />
              {t("articles.views", {
                views: article.viewCount.toLocaleString(getNumberLocale()),
              })}
            </span>
          )}
        </div>
        <ShareButtons title={article.title} slug={article.slug} />
      </header>

      {/* Lead-gen CTA for anonymous visitors */}
      <LeadGenBanner message={t("articles.detail.leadGen")} />

      {/* Key takeaways */}
      <KeyTakeaways takeaways={article.keyTakeaways} />

      <LegalDisclaimer
        variant={article.category === "costs_and_taxes" ? "combined" : "legal"}
        layout="compact"
      />

      {/* Main content area with sidebar */}
      <div className="grid gap-8 lg:grid-cols-[1fr_250px]">
        {/* Article content */}
        <div className="min-w-0 space-y-3 text-muted-foreground [&_a:hover]:underline [&_a]:text-primary [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:pt-5 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:pt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_strong]:font-medium [&_strong]:text-foreground [&_table]:w-full [&_table]:text-sm [&_td]:border-b [&_td]:py-2 [&_th]:border-b [&_th]:py-2 [&_th]:text-left [&_th]:font-medium [&_th]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
          <Markdown
            remarkPlugins={[remarkGfm]}
            components={{
              // Article body content must never introduce a second <h1> —
              // the page title above already owns that role, so demote any
              // level-1 heading from the markdown itself to an <h2>.
              h1: ({ children, ...rest }) => {
                const text = String(children)
                const id = text
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/(^-|-$)/g, "")
                return (
                  <h2 id={id} {...rest}>
                    {children}
                  </h2>
                )
              },
              h2: ({ children, ...rest }) => {
                const text = String(children)
                const id = text
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/(^-|-$)/g, "")
                return (
                  <h2 id={id} {...rest}>
                    {children}
                  </h2>
                )
              },
              h3: ({ children, ...rest }) => {
                const text = String(children)
                const id = text
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/(^-|-$)/g, "")
                return (
                  <h3 id={id} {...rest}>
                    {children}
                  </h3>
                )
              },
            }}
          >
            {article.content}
          </Markdown>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 hidden lg:block">
          <TableOfContents items={tocItems} />

          {article.relatedLawIds.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">
                  {t("articles.detail.relatedLaws")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                {article.relatedLawIds.map((lawId) => (
                  <Link
                    key={lawId}
                    to="/laws/$lawId"
                    params={{ lawId }}
                    className="block text-sm text-primary hover:underline"
                  >
                    {t("articles.detail.viewLaw")}
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      {/* Rating */}
      <RatingWidget
        slug={article.slug}
        helpfulCount={article.helpfulCount}
        notHelpfulCount={article.notHelpfulCount}
        userRating={article.userRating}
      />

      {/* Related articles */}
      {article.relatedArticles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">
            {t("articles.detail.relatedArticles")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {article.relatedArticles.map((related) => (
              <ArticleCard key={related.id} article={related} />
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

export { ArticleDetail }
