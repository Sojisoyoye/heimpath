import { Link } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { isLoggedIn } from "@/hooks/useAuth"

/******************************************************************************
                              Components
******************************************************************************/

/** Sign-up CTA section shown on public tools pages. Hidden when logged in. */
function ToolsCta() {
  const { t } = useTranslation("tools")
  // Read the auth cookie after mount so prerendered markup hydrates cleanly.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])
  if (loggedIn) return null

  return (
    <section className="border-t py-12">
      <div className="mx-auto max-w-2xl space-y-4 px-4 text-center">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">
          {t("cta.title")}
        </h2>
        <p className="text-muted-foreground">{t("cta.body")}</p>
        <div className="flex items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/signup">{t("cta.signUp")}</Link>
          </Button>
          <Button variant="outline" asChild size="lg">
            <Link to="/login">{t("cta.logIn")}</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

/** Inline sign-up CTA shown inside calculator results when not logged in. */
function SaveSignUpCta() {
  const { t } = useTranslation("tools")

  return (
    <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{t("cta.save")}</p>
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link to="/signup">{t("cta.saveButton")}</Link>
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SaveSignUpCta, ToolsCta }
