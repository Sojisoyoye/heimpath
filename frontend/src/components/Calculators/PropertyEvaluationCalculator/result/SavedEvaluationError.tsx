/**
 * Saved Evaluation Error
 * Shown when /evaluate?evaluation=<id> can't be opened. "missing": it was
 * deleted or belongs to another account (404) or the id is malformed (422).
 * "failed": anything else (network, server), with a retry.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

export type SavedLoadError = "missing" | "failed"

interface IProps {
  kind: SavedLoadError
  onRetry: () => void
  headingLevel?: 1 | 2
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A short message and one way forward. */
function SavedEvaluationError(props: IProps) {
  const { kind, onRetry, headingLevel = 1 } = props
  const { t } = useTranslation("evaluate")
  const Heading = headingLevel === 1 ? "h1" : "h2"

  return (
    <div
      className="mx-auto max-w-[640px] py-10"
      data-testid="saved-evaluation-error"
    >
      <Heading className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">
        {t("result.savedError.heading")}
      </Heading>
      <p className="mt-2 text-muted-foreground">
        {kind === "missing"
          ? t("result.savedError.missing")
          : t("result.savedError.failed")}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {kind === "failed" && (
          <Button
            size="lg"
            className="px-5"
            onClick={onRetry}
            data-primary-cta=""
          >
            {t("result.calcError.retry")}
          </Button>
        )}
        <Button
          size="lg"
          variant={kind === "missing" ? "default" : "outline"}
          className="px-5"
          asChild
          data-primary-cta={kind === "missing" ? "" : undefined}
        >
          <Link to="/evaluate" search={{}}>
            {t("result.savedError.checkNew")}
          </Link>
        </Button>
        <Button size="lg" variant="outline" className="px-4" asChild>
          <Link to="/dashboard">{t("result.yourProperties")}</Link>
        </Button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedEvaluationError }
