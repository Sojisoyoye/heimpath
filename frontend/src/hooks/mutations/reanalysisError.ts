/**
 * Toast copy for a failed "re-run in my language" request (task #323)
 */

import { ApiError } from "@/client"
import { i18next } from "@/i18n"

/** A short, translated message for a failed re-run of an AI analysis. */
export function reanalysisErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) {
    return i18next.t("common:aiLanguage.errors.rateLimited")
  }
  if (err instanceof ApiError && err.status === 403) {
    return i18next.t("common:aiLanguage.errors.pageLimit")
  }
  return i18next.t("common:aiLanguage.errors.failed")
}
