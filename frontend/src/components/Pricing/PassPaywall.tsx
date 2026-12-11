/**
 * Pass Paywall
 * Shown in place of a paid feature to signed-in users without a pass.
 * Public calculators stay free as the try-before-you-buy layer (#322 a).
 */

import { Link } from "@tanstack/react-router"
import { Lock } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

import { PassCard } from "./PassCard"

interface IProps {
  title: string
  description: string
  /** Where to send people who are not ready to pay yet. */
  freeAlternative?: { to: string; label: string }
}

/** Default component. Explains the pass and offers it. */
function PassPaywall(props: Readonly<IProps>) {
  const { t } = useTranslation("pricing")
  const {
    title,
    description,
    freeAlternative = { to: "/tools", label: t("paywall.freeCalculators") },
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
        <Trans
          t={t}
          i18nKey="paywall.notReady"
          values={{ label: freeAlternative.label }}
          components={{
            free: (
              <Link to={freeAlternative.to} className="font-medium underline" />
            ),
          }}
        />
      </p>
    </div>
  )
}

export { PassPaywall }
