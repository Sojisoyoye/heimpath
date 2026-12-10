import { Fragment, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

/**
 * Re-mounts the app when the language changes, so every formatted number and
 * date follows the new language, not only components that call t().
 * Switching language is rare, so a full re-render is fine.
 */
export function LocaleRoot({ children }: Readonly<{ children: ReactNode }>) {
  const { i18n } = useTranslation()
  return <Fragment key={i18n.language}>{children}</Fragment>
}
