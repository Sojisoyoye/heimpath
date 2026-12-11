/**
 * Shared Result CTA
 * The one call to action on every shared calculation page: check your own
 * apartment with the free evaluation tool (/tools/roi-calculator, no account),
 * the same target as the header's "Check a property for free".
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  heading?: string
  description?: string
  /** Replaces the default primary button (the free evaluation tool). */
  action?: ReactNode
  /** Optional secondary link, e.g. a public tool that needs no account. */
  extraAction?: ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

const FREE_EVALUATION_PATH = "/tools/roi-calculator"

/******************************************************************************
                              Components
******************************************************************************/

/** Primary button: the free evaluation tool. */
function CheckYourFlatButton() {
  const { t } = useTranslation("calculators")
  return (
    <Button asChild size="lg">
      <Link to={FREE_EVALUATION_PATH}>
        {t("common.shared.ctaLabel")}
        <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  )
}

/** Default component. Call to action on a shared result page. */
function SharedResultCta(props: Readonly<IProps>) {
  const { t } = useTranslation("calculators")
  const {
    heading = t("common.shared.ctaHeading"),
    description = t("common.shared.ctaDescription"),
    action = <CheckYourFlatButton />,
    extraAction,
  } = props

  return (
    <section
      aria-labelledby="shared-result-cta-heading"
      className="rounded-lg border bg-muted/50 p-6 text-center"
    >
      <h2 id="shared-result-cta-heading" className="mb-2 text-lg font-semibold">
        {heading}
      </h2>
      <p className="mx-auto mb-4 max-w-xl text-sm text-muted-foreground">
        {description}
      </p>
      <div className="flex flex-col items-center gap-2">
        {action}
        {extraAction}
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultCta }
