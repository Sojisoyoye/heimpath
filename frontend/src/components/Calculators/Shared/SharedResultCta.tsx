/**
 * Shared Result CTA
 * Footer card on shared calculation pages: sign up / log in for visitors,
 * or a link straight to the calculator for logged-in users.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { isLoggedIn } from "@/hooks/useAuth"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  heading: string
  description: string
  /** `/calculators?tab=` value of the calculator; omit for the hub. */
  calculatorTab?: string
  /** Optional extra action, e.g. a public tool that needs no account. */
  extraAction?: ReactNode
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Call to action below a shared result. */
function SharedResultCta(props: Readonly<IProps>) {
  const { heading, description, calculatorTab, extraAction } = props
  const calculatorPath = calculatorTab
    ? `/calculators?tab=${calculatorTab}`
    : "/calculators"

  return (
    <section
      aria-labelledby="shared-result-cta-heading"
      className="rounded-lg border bg-muted/50 p-6 text-center"
    >
      <h2 id="shared-result-cta-heading" className="mb-2 text-lg font-semibold">
        {heading}
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {extraAction}
        {isLoggedIn() ? (
          <Button asChild>
            <Link to="/calculators" search={{ tab: calculatorTab }}>
              {calculatorTab ? "Open the calculator" : "Open the calculators"}
              <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <>
            <Button asChild>
              <Link to="/signup" search={{ redirect: calculatorPath }}>
                Create a free account
                <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/login" search={{ redirect: calculatorPath }}>
                Log in
              </Link>
            </Button>
          </>
        )}
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultCta }
