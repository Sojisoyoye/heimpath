/**
 * Exposé Row
 * "Ask the agent for the documents": the exposé request email, collapsed
 * behind a secondary "Write the email" button. Pass only (task #312).
 */

import { useId, useState } from "react"

import { Button } from "@/components/ui/button"
import { ExposeRequestCard } from "../sections"

interface IProps {
  address: string
  defaultListing?: string
  defaultAgentName?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Secondary action under the result. */
function ExposeRow(props: IProps) {
  const { address, defaultListing, defaultAgentName } = props
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <section className="mt-12 border-y py-5 sm:mt-14">
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h2 className="font-semibold">Ask the agent for the documents</h2>
          <p className="text-sm text-muted-foreground">
            A ready-to-send email in German for the exposé, Teilungserklärung
            and the last three owners' meeting minutes.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="shrink-0 px-4"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Hide the email" : "Write the email"}
        </Button>
      </div>
      <div id={panelId} hidden={!open} className="mt-5">
        {open && (
          <ExposeRequestCard
            address={address}
            defaultListing={defaultListing}
            defaultAgentName={defaultAgentName}
          />
        )}
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ExposeRow }
