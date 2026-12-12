/**
 * Localized Text Block
 * A bio or review in the reader's language, with a way back to the original
 * when it was machine-translated (task #323).
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import type { LocalizedText } from "@/models/professional"

interface IProps {
  value?: LocalizedText
  /** Shown when the API sent no localized text. */
  fallback?: string
  className?: string
  /** Label only, no toggle: for text inside a link (directory cards). */
  compact?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A user-written text with its translation label. */
function LocalizedTextBlock(props: Readonly<IProps>) {
  const { value, fallback, className, compact = false } = props
  const { t } = useTranslation("professionals")
  const [showOriginal, setShowOriginal] = useState(false)

  const text = value?.text ?? fallback
  if (!text) return null
  if (!value?.isMachineTranslated) return <p className={className}>{text}</p>

  if (compact) {
    return (
      <div className="space-y-1">
        <p className={className}>{text}</p>
        <p className="text-xs text-muted-foreground">
          {t("translation.automatic")}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1" data-testid="localized-text">
      <p className={className}>{showOriginal ? value.original : text}</p>
      <p className="text-xs text-muted-foreground">
        {showOriginal ? t("translation.original") : t("translation.automatic")}
        {" · "}
        <button
          type="button"
          className="font-medium text-primary hover:underline"
          aria-pressed={showOriginal}
          onClick={() => setShowOriginal((shown) => !shown)}
        >
          {showOriginal
            ? t("translation.showTranslation")
            : t("translation.showOriginal")}
        </button>
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LocalizedTextBlock }
