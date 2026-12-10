/**
 * Banner for users whose email address is not verified yet. Dismissible; it
 * comes back after RESHOW_DAYS.
 */

import { useMutation, useQuery } from "@tanstack/react-query"
import { X } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"

import { AuthService, type UserPublic, UsersService } from "@/client"
import { isLoggedIn } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

/******************************************************************************
                              Constants
******************************************************************************/

const DISMISS_KEY = "heimpath-email-banner-dismissed-at"
const RESHOW_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

/******************************************************************************
                              Functions
******************************************************************************/

/** True if the banner was dismissed less than RESHOW_DAYS ago. */
function isBannerDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    return Date.now() - Number(raw) < RESHOW_DAYS * DAY_MS
  } catch {
    // No storage (SSR, blocked or private mode): show the banner.
    return false
  }
}

/** Remember the dismissal; without storage it lasts for this page view. */
function rememberDismissal(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  } catch {
    // Storage blocked: nothing to persist.
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Grey banner with a resend link, or nothing. */
function EmailVerificationBanner() {
  const { t } = useTranslation("shell")
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [dismissed, setDismissed] = useState(isBannerDismissed)

  const { data: user } = useQuery<UserPublic | null, Error>({
    queryKey: ["currentUser"],
    queryFn: UsersService.readUserMe,
    enabled: isLoggedIn(),
  })

  const resend = useMutation({
    mutationFn: (email: string) =>
      AuthService.resendVerification({ requestBody: { email } }),
    onSuccess: () => showSuccessToast(t("verifyBanner.sent")),
    onError: handleError.bind(showErrorToast),
  })

  if (!user || user.email_verified !== false || dismissed) return null

  const handleDismiss = () => {
    rememberDismissal()
    setDismissed(true)
  }

  return (
    <div className="border-b bg-muted text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 md:px-8">
        <p className="flex-1">
          {resend.isPending ? (
            t("verifyBanner.sending")
          ) : (
            <Trans
              t={t}
              i18nKey="verifyBanner.text"
              components={{
                resend: (
                  <button
                    type="button"
                    onClick={() => resend.mutate(user.email)}
                    disabled={resend.isSuccess}
                    className="font-medium text-foreground underline underline-offset-2 disabled:opacity-50"
                  />
                ),
              }}
            />
          )}
        </p>
        <button
          type="button"
          aria-label={t("verifyBanner.dismiss")}
          onClick={handleDismiss}
          className="shrink-0 rounded p-1 hover:bg-background"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EmailVerificationBanner }
