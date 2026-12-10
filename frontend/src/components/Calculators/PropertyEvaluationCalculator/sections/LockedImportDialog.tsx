/**
 * Locked Import Dialog
 * Listing import is part of the HeimPath Pass. Without one, the button stays
 * on the form, marked as a pass feature, and explains what it does and how to
 * get it, so visitors know the feature exists. Nothing is sent to the server.
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { Lock } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { isLoggedIn } from "@/hooks/useAuth"

/** Default component. The pass-only import, shown locked. */
function LockedImportDialog() {
  const { t } = useTranslation("evaluate")
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  // Read the auth cookie after mount so prerendered markup hydrates cleanly.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          data-testid="import-listing-locked"
        >
          <Lock aria-hidden="true" className="size-3.5 text-ink-3" />
          {t("import.button")}
          <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {t("import.locked.badge")}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-md"
        data-testid="import-listing-locked-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t("import.locked.title")}</DialogTitle>
          <DialogDescription>
            {t("import.locked.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-3 sm:flex-col sm:items-start">
          <Button asChild>
            {loggedIn ? (
              <Link to="/settings" search={{ tab: "plan" }}>
                {t("import.locked.getPass")}
              </Link>
            ) : (
              <Link to="/pricing">{t("import.locked.getPass")}</Link>
            )}
          </Button>
          {!loggedIn && (
            <p className="text-sm text-muted-foreground">
              {t("import.locked.havePass")}{" "}
              <Link
                to="/login"
                search={{ redirect: pathname }}
                className="font-medium text-foreground underline"
              >
                {t("import.locked.logIn")}
              </Link>
            </p>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LockedImportDialog }
