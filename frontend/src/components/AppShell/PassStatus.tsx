/**
 * Pass status in the top bar: "Pass active until 9 Dec 2027" for pass
 * holders, a quiet "Get the pass" link for users without paid access.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import type { UserPublic } from "@/client"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"
import { getLocale, i18next } from "@/i18n"

interface IProps {
  user: UserPublic | null | undefined
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** "9 Dec 2027" in English, "9. Dez. 2027" in German. */
function formatPassDate(value: string): string {
  return new Intl.DateTimeFormat(getLocale() === "de" ? "de-DE" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Berlin",
  }).format(new Date(value))
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Status text for a user with an active pass, or null. */
function passStatusText(user: UserPublic): string | null {
  // The API clears pass_code once a pass has ended.
  if (!user.pass_code) return null
  if (!user.pass_expires_at) return i18next.t("shell:pass.lifetime")
  return i18next.t("shell:pass.activeUntil", {
    date: formatPassDate(user.pass_expires_at),
  })
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pass status or a quiet link to get the pass. */
function PassStatus(props: Readonly<IProps>) {
  const { user, className } = props
  const { t } = useTranslation("shell")
  if (!user) return null

  const text = passStatusText(user)
  if (text) {
    return (
      <span
        className={cn("text-sm text-muted-foreground", className)}
        data-testid="pass-status"
      >
        {text}
      </span>
    )
  }

  // Admins and legacy subscribers have access without a pass: nothing to say.
  if (hasPaidAccess(user)) return null

  return (
    <Link
      to="/settings"
      search={{ tab: "plan" }}
      className={cn(
        "rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      data-testid="get-pass-link"
    >
      {t("getPass")}
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PassStatus, passStatusText }
