/**
 * Pass status in the top bar: "Pass active until 9 Dec 2027" for pass
 * holders, a quiet "Get the pass" link for users without paid access.
 */

import { Link } from "@tanstack/react-router"

import type { UserPublic } from "@/client"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"

interface IProps {
  user: UserPublic | null | undefined
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PASS_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Berlin",
})

/******************************************************************************
                              Functions
******************************************************************************/

/** Status text for a user with an active pass, or null. */
function passStatusText(user: UserPublic): string | null {
  // The API clears pass_code once a pass has ended.
  if (!user.pass_code) return null
  if (!user.pass_expires_at) return "Lifetime pass"
  return `Pass active until ${PASS_DATE.format(new Date(user.pass_expires_at))}`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pass status or a quiet link to get the pass. */
function PassStatus(props: Readonly<IProps>) {
  const { user, className } = props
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
      Get the pass
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PassStatus, passStatusText }
