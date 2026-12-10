/**
 * Shared Result Message
 * Centered message for the not-found, unavailable and error states.
 */

import { Link } from "@tanstack/react-router"
import { AlertCircle, RotateCw } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  heading: string
  message: string
  cta: ReactNode
  /** Shows a "Try again" button when set. */
  onRetry?: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Icon, heading, message and actions. */
function SharedResultMessage(props: Readonly<IProps>) {
  const { heading, message, cta, onRetry } = props
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-8">
      <div className="space-y-4 py-12 text-center">
        <AlertCircle
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground"
        />
        <h1 className="text-xl font-semibold">{heading}</h1>
        <p className="text-muted-foreground">{message}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {onRetry && (
            <Button onClick={onRetry}>
              <RotateCw aria-hidden="true" className="h-4 w-4" />
              {t("common.shared.tryAgain")}
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/">{t("common.shared.home")}</Link>
          </Button>
        </div>
      </div>
      {cta}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultMessage }
