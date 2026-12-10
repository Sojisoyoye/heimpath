/**
 * Nav Card
 * One clickable card or hairline row that leads somewhere: a law, a term, an
 * article, a calculator or a guide. Calm palette: ink text, an optional plain
 * teal line icon (no tile), no shadow. The border turns teal on hover and
 * keyboard focus.
 */

import { Link, type LinkProps } from "@tanstack/react-router"
import { ChevronRight, type LucideIcon } from "lucide-react"
import { type ReactNode, useId } from "react"

import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"

interface INavCardTag {
  label: string
  /** `destructive` only for real risk. */
  variant?: "outline" | "destructive"
}

interface INavCardProps {
  title: string
  /** One line, clamped to two. */
  description?: string
  to?: LinkProps["to"]
  params?: Record<string, string>
  search?: Record<string, unknown>
  /** Used instead of `to`: the card becomes a button. */
  onClick?: () => void
  icon?: LucideIcon
  /** Quiet line under the title, e.g. "§ 311b BGB" or "2 min read". */
  meta?: ReactNode
  tags?: INavCardTag[]
  /** Replaces the chevron, e.g. a bookmark button. Stays focusable. */
  trailing?: ReactNode
  /** `row` is a hairline list row, as on /learn. */
  layout?: "card" | "row"
  headingLevel?: "h2" | "h3"
  className?: string
  "data-testid"?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** The link or button stretches over the card so the whole card clicks. */
const ACTION_CLASS =
  "text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"

const LAYOUT_CLASS = {
  card: "h-full items-start rounded-lg border bg-card p-4 hover:border-primary/60 has-[[data-slot=navcard-action]:focus-visible]:border-primary",
  row: "items-center border-b py-4 hover:bg-muted",
} as const

/******************************************************************************
                              Components
******************************************************************************/

/** Title as a link, a button or plain text. */
function NavCardAction(
  props: Readonly<
    Pick<INavCardProps, "title" | "to" | "params" | "search" | "onClick"> & {
      describedBy?: string
      rounded: boolean
    }
  >,
) {
  const { title, to, params, search, onClick, describedBy, rounded } = props
  const className = cn(ACTION_CLASS, rounded && "after:rounded-lg")

  if (to) {
    return (
      <Link
        to={to}
        params={params as never}
        search={search as never}
        aria-describedby={describedBy}
        data-slot="navcard-action"
        className={className}
      >
        {title}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-describedby={describedBy}
        data-slot="navcard-action"
        className={cn(className, "cursor-pointer")}
      >
        {title}
      </button>
    )
  }
  return <>{title}</>
}

/** Default component. Clickable card or row with title and description. */
function NavCard(props: Readonly<INavCardProps>) {
  const {
    title,
    description,
    icon: Icon,
    meta,
    tags,
    trailing,
    layout = "card",
    headingLevel = "h3",
    className,
  } = props
  const Heading = headingLevel
  const descriptionId = useId()
  const isCard = layout === "card"

  return (
    <div
      className={cn(
        "group relative flex gap-3 transition-colors",
        LAYOUT_CLASS[layout],
        className,
      )}
      data-testid={props["data-testid"]}
    >
      {Icon && (
        <Icon className="mt-px size-5 shrink-0 text-primary" aria-hidden />
      )}
      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <Heading className="line-clamp-2 text-[15px] font-medium leading-snug text-foreground">
          <NavCardAction
            title={title}
            to={props.to}
            params={props.params}
            search={props.search}
            onClick={props.onClick}
            describedBy={description ? descriptionId : undefined}
            rounded={isCard}
          />
        </Heading>
        {meta && <p className="mt-0.5 text-[13px] text-ink-3">{meta}</p>}
        {description && (
          <p
            id={descriptionId}
            className="mt-1 line-clamp-2 text-sm text-muted-foreground"
          >
            {description}
          </p>
        )}
        {tags && tags.length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2.5">
            {tags.map((tag) => (
              <Badge key={tag.label} variant={tag.variant ?? "outline"}>
                {tag.label}
              </Badge>
            ))}
          </div>
        )}
      </div>
      <div
        className={cn(
          "relative z-10 flex shrink-0 items-center",
          !trailing && "pointer-events-none",
          isCard && !trailing && "self-center",
        )}
      >
        {trailing ?? <ChevronRight className="size-4 text-ink-3" aria-hidden />}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { INavCardProps, INavCardTag }
export { NavCard }
export default NavCard
