/**
 * Shared Result CTA
 * The one call to action on every shared calculation page: check your own
 * flat with the free evaluation tool (/tools/roi-calculator, no account),
 * the same target as the header's "Check a property for free".
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  heading?: string
  description?: string
  /** Optional secondary link, e.g. a public tool that needs no account. */
  extraAction?: ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

export const SHARED_CTA_LABEL = "Check your own flat for free"
const FREE_EVALUATION_PATH = "/tools/roi-calculator"
const DEFAULT_HEADING = "Is the flat you want a good deal?"
const DEFAULT_DESCRIPTION =
  "Enter the price and rent of any flat in Germany and see the monthly cashflow, the cash you need and the yield. No account needed."

/******************************************************************************
                              Components
******************************************************************************/

/** Primary button: the free evaluation tool. */
function CheckYourFlatButton() {
  return (
    <Button asChild size="lg">
      <Link to={FREE_EVALUATION_PATH}>
        {SHARED_CTA_LABEL}
        <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  )
}

/** Default component. Call to action on a shared result page. */
function SharedResultCta(props: Readonly<IProps>) {
  const {
    heading = DEFAULT_HEADING,
    description = DEFAULT_DESCRIPTION,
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
        <CheckYourFlatButton />
        {extraAction}
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultCta }
