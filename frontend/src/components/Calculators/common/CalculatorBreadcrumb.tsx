/**
 * Calculator Breadcrumb
 * Quiet trail above a calculator's title: "Calculators / Hidden costs".
 * Same look as the learn pages' breadcrumb, without the "Learn" root. When
 * another page opened the calculator (the evaluation's "Estimate market
 * rent"), the first crumb leads back to that page instead.
 */

import { Link, useRouter } from "@tanstack/react-router"
import type { MouseEvent, Ref } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

interface IProps {
  /** The current calculator, e.g. "Hidden costs". */
  current: string
  /** The page that opened the calculator; replaces the "Calculators" crumb. */
  back?: { label: string; href: string }
  /** Receives the first crumb, focused when opened from the hub. */
  rootRef?: Ref<HTMLAnchorElement>
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Calculators / <current>" trail. */
function CalculatorBreadcrumb(props: Readonly<IProps>) {
  const { current, back, rootRef, className } = props
  const router = useRouter()
  const { t } = useTranslation("calculators")

  // A validated same-origin path with its query; push it so the page's
  // draft (kept in storage) comes back without a reload.
  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!back || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    router.history.push(back.href)
  }

  return (
    <Breadcrumb
      aria-label={t("common.breadcrumb")}
      className={cn("mb-5", className)}
    >
      <BreadcrumbList className="flex-nowrap gap-0 text-[13px] text-muted-foreground sm:gap-0">
        <BreadcrumbItem className="shrink-0 whitespace-nowrap">
          <BreadcrumbLink asChild>
            {back ? (
              <a
                ref={rootRef}
                href={back.href}
                onClick={handleBack}
                data-testid="calculator-back-link"
              >
                {back.label}
              </a>
            ) : (
              <Link
                ref={rootRef}
                to="/calculators"
                search={(prev) => ({
                  ...prev,
                  tab: undefined,
                  from: undefined,
                  saved: undefined,
                })}
                activeOptions={{ exact: true, includeSearch: true }}
              >
                {t("hub.pageTitle")}
              </Link>
            )}
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="shrink-0 px-2">/</BreadcrumbSeparator>
        <BreadcrumbItem className="min-w-0">
          <span aria-current="page" className="block truncate">
            {current}
          </span>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CalculatorBreadcrumb }
