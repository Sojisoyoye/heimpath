/**
 * Language switching for the app (task #323).
 *
 * setLanguage saves the choice to the account (when logged in) and to this
 * device, then switches the app. useAccountLanguage applies the account's
 * saved language after login, unless the URL names a language (/de/...).
 */

import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { type UserPublic, UsersService } from "@/client"
import { FEATURES } from "@/common/constants/features"
import { changeLocale, isLocale, type Locale, localeFromPath } from "./index"

export function useLanguage() {
  const { i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [isSaving, setIsSaving] = useState(false)
  const locale: Locale = isLocale(i18n.language) ? i18n.language : "en"

  async function setLanguage(next: Locale): Promise<void> {
    if (next === locale) return
    const user = queryClient.getQueryData<UserPublic | null>(["currentUser"])
    if (user) {
      setIsSaving(true)
      try {
        const updated = await UsersService.updateUserMe({
          requestBody: { preferred_language: next },
        })
        queryClient.setQueryData(["currentUser"], updated)
      } catch {
        // The device keeps the choice even if saving to the account failed.
      } finally {
        setIsSaving(false)
      }
    }
    // Switch last: the app re-mounts when the language changes.
    await changeLocale(next)
  }

  return { locale, setLanguage, isSaving }
}

/** Apply the account's saved language once the user is loaded. */
export function useAccountLanguage(user: UserPublic | null | undefined) {
  const { i18n } = useTranslation()
  const saved = user?.preferred_language

  useEffect(() => {
    if (!FEATURES.germanLanguage || !isLocale(saved)) return
    if (
      typeof window !== "undefined" &&
      localeFromPath(window.location.pathname)
    )
      return
    if (saved !== i18n.language) void changeLocale(saved)
  }, [saved, i18n.language])
}
