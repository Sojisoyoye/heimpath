/**
 * App footer: copyright and the legal links (the imprint must stay reachable
 * from every page, DDG §5), plus feedback.
 */

import { Link } from "@tanstack/react-router"
import { useState } from "react"

import { cn } from "@/common/utils"
import { FeedbackDialog } from "@/components/Feedback/FeedbackDialog"

/******************************************************************************
                              Constants
******************************************************************************/

const LEGAL_LINKS = [
  { label: "Imprint", to: "/imprint" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
] as const

const LINK_CLASS =
  "rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Quiet one-line footer below the page content. */
function AppFooter(props: Readonly<{ className?: string }>) {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false)

  return (
    <footer
      className={cn("mx-auto w-full px-4 pb-12 md:px-8", props.className)}
      data-testid="app-footer"
    >
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-3">
        <span>&copy; {new Date().getFullYear()} HeimPath</span>
        {LEGAL_LINKS.map((link) => (
          <Link key={link.to} to={link.to} className={LINK_CLASS}>
            {link.label}
          </Link>
        ))}
        <button
          type="button"
          className={LINK_CLASS}
          onClick={() => setIsFeedbackOpen(true)}
        >
          Feedback
        </button>
      </div>
      <FeedbackDialog open={isFeedbackOpen} onOpenChange={setIsFeedbackOpen} />
    </footer>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AppFooter }
