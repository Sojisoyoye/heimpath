import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { STATE_COUNT } from "@/common/constants/marketing"
import { formatPassOffer, PASS_FALLBACK } from "@/common/constants/passes"
import { passLaunchNote } from "@/common/utils/passCopy"
import { Appearance } from "@/components/Common/Appearance"
import { LanguageSwitch } from "@/components/Common/LanguageSwitch"
import { Logo } from "@/components/Common/Logo"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { Footer } from "./Footer"

interface IProps {
  children: React.ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

// The three outcome lines, in the copy deck's order (copy deck §3).
const OUTCOME_KEYS = ["monthlyCost", "purchaseCosts", "redFlags"] as const

/** Text link style shared by the auth pages. */
const AUTH_LINK_CLASS =
  "rounded-sm font-medium text-foreground underline underline-offset-4 decoration-foreground/30 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/******************************************************************************
                              Components
******************************************************************************/

/** Desktop side panel: the one-liner and what you get, in plain ink. */
function OutcomePanel() {
  const { t } = useTranslation("auth")
  // The live price (e.g. the launch offer) once the API answers.
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const launchNote = passLaunchNote(pass)
  return (
    <aside className="hidden border-r bg-muted/60 px-12 py-10 lg:flex xl:px-16">
      {/* Pinned to the divider, so on wide screens the copy sits near the
          form instead of drifting to the far left edge. */}
      <div className="ml-auto flex w-full max-w-md flex-col">
        <Logo variant="full" />
        <div className="my-auto py-12">
          <p className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-balance">
            {t("layout.tagline")}
          </p>
          <ol className="mt-8">
            {OUTCOME_KEYS.map((key, i) => (
              <li
                key={key}
                className="grid grid-cols-[24px_1fr] gap-x-3 border-t py-4 last:border-b"
              >
                <span className="tabular-nums text-sm text-ink-3">{i + 1}</span>
                <div>
                  <p className="font-medium">
                    {t(`layout.outcomes.${key}.title`)}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {t(`layout.outcomes.${key}.description`, {
                      states: STATE_COUNT,
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-ink-3">
          {t("layout.offer", {
            offer: formatPassOffer({
              ...pass,
              vat_note: PASS_FALLBACK.vat_note,
            }),
          })}
          {launchNote && ` ${launchNote}`}
        </p>
      </div>
    </aside>
  )
}

/**
 * "New to HeimPath? Create an account": the question, a real space and the
 * link, set apart from the form above by space and a hairline.
 */
function AuthSwitchLine(props: {
  question: string
  linkText: string
  to: "/login" | "/signup"
  search?: { redirect?: string }
}) {
  const { question, linkText, to, search } = props
  return (
    <p
      className="mt-2 border-t pt-6 text-center text-sm text-muted-foreground"
      data-testid="auth-switch-line"
    >
      {question}{" "}
      <Link to={to} search={search} className={AUTH_LINK_CLASS}>
        {linkText}
      </Link>
    </p>
  )
}

/** Default component. Auth page layout: a centred form column, with a quiet
 * outcome panel beside it on large screens. */
function AuthLayout(props: IProps) {
  const { children } = props

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <OutcomePanel />

      <div className="flex min-w-0 flex-col">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          <div className="lg:hidden">
            <Logo variant="full" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch />
            <Appearance />
          </div>
        </div>
        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:justify-start lg:px-16 xl:px-24">
          <div className="w-full max-w-sm">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

/** Centered title and subtitle above an auth form. */
function AuthFormHeader(props: Readonly<{ title: string; subtitle: string }>) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <h1 className="text-2xl font-bold">{props.title}</h1>
      <p className="text-sm text-muted-foreground">{props.subtitle}</p>
    </div>
  )
}

/** "Remember your password? Log in" under the password forms. */
function RememberPasswordLine() {
  const { t } = useTranslation("auth")
  return (
    <div className="text-center text-sm text-muted-foreground">
      {t("common.rememberPassword")}{" "}
      <Link
        to="/login"
        className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
      >
        {t("common.logIn")}
      </Link>
    </div>
  )
}

export { AuthFormHeader, AuthLayout, AuthSwitchLine, RememberPasswordLine }
