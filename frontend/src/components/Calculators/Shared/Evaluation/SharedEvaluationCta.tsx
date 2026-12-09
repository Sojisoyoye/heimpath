/**
 * Shared Evaluation CTA
 * Footer card inviting the visitor to sign up.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. CTA footer linking to signup. */
function SharedEvaluationCta() {
  return (
    <div className="rounded-lg border bg-muted/50 p-6 text-center">
      <p className="text-lg font-semibold mb-2">
        Create your own evaluation on HeimPath
      </p>
      <p className="text-sm text-muted-foreground mb-4">
        Analyze investment properties, track your buying journey, and more.
      </p>
      <Button asChild>
        <Link to="/signup">
          Get Started
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedEvaluationCta }
