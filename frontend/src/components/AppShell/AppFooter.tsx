/**
 * App footer: copyright and the legal links (the imprint must stay reachable
 * from every page, DDG §5), plus feedback.
 */

import { Link } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { FeedbackDialog } from "@/components/Feedback/FeedbackDialog"

/******************************************************************************
                              Constants
******************************************************************************/

const LEGAL_LINKS = [
  { key: "imprint", to: "/imprint" },
  { key: "privacy", to: "/privacy" },
  { key: "terms", to: "/terms" },
  { key: "contact", to: "/contact" },
] as const

const LINK_CLASS =
  "rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Quiet one-line footer below the page content. */
function AppFooter(props: Readonly<{ className?: string }>) {
  const { t } = useTranslation("shell")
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
            {t(`footer.${link.key}`)}
          </Link>
        ))}
        <button
          type="button"
          className={LINK_CLASS}
          onClick={() => setIsFeedbackOpen(true)}
        >
          {t("footer.feedback")}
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
