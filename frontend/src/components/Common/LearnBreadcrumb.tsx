/**
 * Learn Breadcrumb
 * Quiet trail above the H1 of the reading pages: "Learn / Laws / Title".
 * "Learn" leads only logged-in users (the hub needs a login). A trail of one
 * crumb would only repeat the H1, so it is not shown.
 */

import { Link, type LinkProps } from "@tanstack/react-router"
import { Fragment } from "react"

import { cn } from "@/common/utils"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { isLoggedIn } from "@/hooks/useAuth"

interface ILearnBreadcrumbItem {
  label: string
  to?: LinkProps["to"]
  params?: Record<string, string>
}

interface IProps {
  /** Crumbs after "Learn"; the last one is the current page. */
  items: ILearnBreadcrumbItem[]
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const LEARN_CRUMB: ILearnBreadcrumbItem = { label: "Learn", to: "/learn" }

/******************************************************************************
                              Components
******************************************************************************/

/** One crumb: a link, plain text, or the current page. */
function Crumb(
  props: Readonly<{ item: ILearnBreadcrumbItem; isCurrent: boolean }>,
) {
  const { item, isCurrent } = props

  if (isCurrent) {
    return (
      <span aria-current="page" className="block truncate">
        {item.label}
      </span>
    )
  }
  if (item.to) {
    return (
      <BreadcrumbLink asChild>
        <Link
          to={item.to}
          params={item.params as never}
          activeOptions={{ exact: true }}
        >
          {item.label}
        </Link>
      </BreadcrumbLink>
    )
  }
  return <span>{item.label}</span>
}

/** Default component. Breadcrumb trail for the reading pages. */
function LearnBreadcrumb(props: Readonly<IProps>) {
  const { items, className } = props
  const crumbs = isLoggedIn() ? [LEARN_CRUMB, ...items] : items

  if (crumbs.length < 2) return null

  return (
    <Breadcrumb aria-label="Breadcrumb" className={cn("mb-5", className)}>
      <BreadcrumbList className="flex-nowrap gap-0 text-[13px] text-muted-foreground sm:gap-0">
        {crumbs.map((item, i) => {
          const isCurrent = i === crumbs.length - 1
          return (
            <Fragment key={`${item.label}-${i}`}>
              {i > 0 && (
                <BreadcrumbSeparator className="shrink-0 px-2">
                  /
                </BreadcrumbSeparator>
              )}
              <BreadcrumbItem
                className={isCurrent ? "min-w-0" : "shrink-0 whitespace-nowrap"}
              >
                <Crumb item={item} isCurrent={isCurrent} />
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ILearnBreadcrumbItem }
export { LearnBreadcrumb }
export default LearnBreadcrumb
