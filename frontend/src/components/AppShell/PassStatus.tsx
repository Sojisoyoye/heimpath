/**
 * Pass link in the top bar: a quiet "Get the pass" link for users without
 * paid access. Pass holders see nothing here; the end date is in Settings.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import type { UserPublic } from "@/client"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"

interface IProps {
  user: UserPublic | null | undefined
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A quiet link to get the pass, or nothing. */
function PassStatus(props: Readonly<IProps>) {
  const { user, className } = props
  const { t } = useTranslation("shell")
  if (!user || user.pass_code || hasPaidAccess(user)) return null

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

export { PassStatus }
