/**
 * Rentflow Hand-off Banner
 * Shown when a user has 6+ properties — suggests Rentflow for advanced accounting.
 */

import { ExternalLink, X } from "lucide-react"
import * as React from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

/******************************************************************************
                              Constants
******************************************************************************/

const STORAGE_KEY = "rentflow_prompt_dismissed"
const RENTFLOW_URL = "https://www.rentflow.de"
const PROPERTY_THRESHOLD = 6

/******************************************************************************
                              Components
******************************************************************************/

interface IProps {
  propertyCount: number
}

/** Dismissible banner recommending Rentflow for large portfolios (6+ properties). */
function RentflowBanner({ propertyCount }: Readonly<IProps>) {
  const { t } = useTranslation("portfolio")
  const [dismissed, setDismissed] = React.useState<boolean>(
    () => localStorage.getItem(STORAGE_KEY) === "true",
  )

  if (propertyCount < PROPERTY_THRESHOLD || dismissed) return null

  const handleDismiss = () => {
    localStorage.setItem(STORAGE_KEY, "true")
    setDismissed(true)
  }

  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border px-4 py-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {t("rentflow.heading", { number: propertyCount })}
          </span>{" "}
          {t("rentflow.body")}
        </p>
        <Button
          variant="link"
          size="sm"
          className="h-auto shrink-0 p-0 text-sm text-primary"
          asChild
        >
          <a
            href={RENTFLOW_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1"
          >
            {t("rentflow.learnMore")}
            <ExternalLink className="h-4 w-4 text-primary" />
          </a>
        </Button>
      </div>
      <button
        type="button"
        aria-label={t("rentflow.dismiss")}
        onClick={handleDismiss}
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentflowBanner }
