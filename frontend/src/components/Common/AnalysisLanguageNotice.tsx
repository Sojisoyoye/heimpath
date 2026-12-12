/**
 * Analysis Language Notice
 * Shown above a saved AI analysis written in another language than the UI,
 * with a button that writes it again in the UI language (task #323)
 */

import { Languages, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { AnalysisLanguage } from "@/models/contract"

interface IProps {
  /** Language the saved analysis was written in. */
  language: AnalysisLanguage
  isPending: boolean
  onRerun: () => void
  /** Optional line under the notice, e.g. how to get a fresh analysis. */
  hint?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Renders nothing when the analysis matches the UI. */
function AnalysisLanguageNotice(props: Readonly<IProps>) {
  const { language, isPending, onRerun, hint } = props
  const { t, i18n } = useTranslation("common")
  const uiLanguage = i18n.resolvedLanguage

  if ((uiLanguage !== "en" && uiLanguage !== "de") || uiLanguage === language) {
    return null
  }

  return (
    <div
      aria-live="polite"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-3 py-2 text-sm"
      data-testid="analysis-language-notice"
    >
      <Languages
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-muted-foreground"
      />
      {isPending ? (
        <span className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground">
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 shrink-0 animate-spin"
          />
          {t("aiLanguage.rerunning")}
        </span>
      ) : (
        <>
          <span className="text-muted-foreground">
            {t(`aiLanguage.notice.${language}`)}
          </span>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 whitespace-normal text-left"
            onClick={onRerun}
            data-testid="analysis-language-rerun"
          >
            {t("aiLanguage.rerun")}
          </Button>
          {hint && (
            <p
              className="basis-full text-xs text-muted-foreground"
              data-testid="analysis-language-hint"
            >
              {hint}
            </p>
          )}
        </>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AnalysisLanguageNotice }
