/**
 * Pass Paywall
 * Shown in place of a paid feature to signed-in users without a pass.
 * Public calculators stay free as the try-before-you-buy layer (#322 a).
 */

import { Link } from "@tanstack/react-router"
import { Lock } from "lucide-react"

import { PassCard } from "./PassCard"

interface IProps {
  title: string
  description: string
  /** Where to send people who are not ready to pay yet. */
  freeAlternative?: { to: string; label: string }
}

/** Default component. Explains the pass and offers it. */
function PassPaywall(props: IProps) {
  const {
    title,
    description,
    freeAlternative = { to: "/tools", label: "Try the free calculators" },
  } = props

  return (
    <div className="space-y-8" data-testid="pass-paywall">
      <div className="mx-auto max-w-2xl space-y-3 text-center">
        <Lock className="mx-auto h-8 w-8" aria-hidden="true" />
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <PassCard />
      <p className="text-center text-sm text-muted-foreground">
        Not ready yet?{" "}
        <Link to={freeAlternative.to} className="font-medium underline">
          {freeAlternative.label}
        </Link>
        , no account needed.
      </p>
    </div>
  )
}

export { PassPaywall }
