/**
 * Shared Result Page
 * Public shell for a read-only shared calculation: marketing header and
 * footer around the status-dependent body.
 */

import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import { SharedResultBody } from "./SharedResultBody"
import type { ISharedResultPageProps } from "./types"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Public page frame for a shared calculation. */
function SharedResultPage(props: Readonly<ISharedResultPageProps>) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-5xl p-6 md:p-8">
          <SharedResultBody {...props} />
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultPage }
