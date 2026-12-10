/**
 * Result Header
 * Breadcrumb (saved evaluations), meta line, the verdict sentence and one
 * explanatory sentence (in-app UX redesign §4.6, mockup evaluation-result).
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import type { IVerdict } from "./verdict"

interface IProps {
  verdict: IVerdict
  /** "Leipzig-Gohlis · 62 m² · €189,000 · to rent out" */
  meta: string
  /** Name of the saved evaluation; shows the breadcrumb when set. */
  savedName?: string | null
  headingLevel?: 1 | 2
  /** Receives the verdict heading, focused after a step change. */
  headingRef?: (element: HTMLHeadingElement | null) => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The answer, said as a sentence. */
function ResultHeader(props: IProps) {
  const { verdict, meta, savedName, headingLevel = 1, headingRef } = props
  const { t } = useTranslation(["evaluate", "calculators"])
  const Heading = headingLevel === 1 ? "h1" : "h2"

  return (
    <header className="animate-in fade-in slide-in-from-bottom-1 duration-200 motion-reduce:animate-none">
      {savedName && (
        <nav
          aria-label={t("calculators:common.breadcrumb")}
          className="mb-5 text-sm text-ink-3 sm:mb-7"
        >
          <Link to="/dashboard" className="hover:text-foreground">
            {t("evaluate:result.yourProperties")}
          </Link>
          <span aria-hidden="true" className="px-2">
            /
          </span>
          <span data-testid="evaluation-breadcrumb-name">{savedName}</span>
        </nav>
      )}
      <p
        className="text-sm text-muted-foreground"
        data-testid="evaluation-meta"
      >
        {meta}
      </p>
      <Heading
        ref={headingRef}
        tabIndex={-1}
        className="mt-2 max-w-[22ch] text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] outline-none sm:text-[44px]"
        data-testid="evaluation-verdict"
        data-tone={verdict.tone}
      >
        {verdict.lead}
        {verdict.amount && (
          <span
            className={cn(
              "tabular-nums",
              verdict.tone === "loss" && "text-destructive",
            )}
          >
            {verdict.amount}
          </span>
        )}
        {verdict.tail && (
          <span className="whitespace-nowrap">{verdict.tail}</span>
        )}
      </Heading>
      <p className="mt-4 max-w-[56ch] text-base leading-normal text-muted-foreground sm:text-lg">
        {verdict.support}
      </p>
    </header>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ResultHeader }
