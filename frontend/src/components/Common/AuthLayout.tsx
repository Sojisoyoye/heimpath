import { Link } from "@tanstack/react-router"

import { STATE_COUNT } from "@/common/constants/marketing"
import { formatPassOffer, PASS_FALLBACK } from "@/common/constants/passes"
import { Appearance } from "@/components/Common/Appearance"
import { Logo } from "@/components/Common/Logo"
import { Footer } from "./Footer"

interface IProps {
  children: React.ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

// The three outcome lines, in the copy deck's order (copy deck §3).
const OUTCOMES = [
  {
    title: "Monthly cost and cashflow",
    description:
      "What the property costs you each month, after rent, loan and running costs.",
  },
  {
    title: "Every purchase cost by state",
    description: `Transfer tax, notary, land registry and agent fees for all ${STATE_COUNT} states, before you sign.`,
  },
  {
    title: "Red flags before you sign",
    description:
      "The risks in the numbers and the listing, and the documents to ask the agent for.",
  },
] as const

/** Text link style shared by the auth pages. */
const AUTH_LINK_CLASS =
  "rounded-sm font-medium text-foreground underline underline-offset-4 decoration-foreground/30 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/******************************************************************************
                              Components
******************************************************************************/

/** Desktop side panel: the one-liner and what you get, in plain ink. */
function OutcomePanel() {
  return (
    <aside className="hidden flex-col border-r bg-muted/60 px-12 py-10 lg:flex xl:px-16">
      <Logo variant="full" />
      <div className="my-auto max-w-md py-12">
        <p className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-balance">
          Know if a German property is worth buying.
        </p>
        <ol className="mt-8">
          {OUTCOMES.map((outcome, i) => (
            <li
              key={outcome.title}
              className="grid grid-cols-[24px_1fr] gap-x-3 border-t py-4 last:border-b"
            >
              <span className="tabular-nums text-sm text-ink-3">{i + 1}</span>
              <div>
                <p className="font-medium">{outcome.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {outcome.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-sm text-ink-3">
        Free calculators · HeimPath Pass {formatPassOffer(PASS_FALLBACK)}
      </p>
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
          <div className="ml-auto">
            <Appearance />
          </div>
        </div>
        <main className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:items-center sm:px-6 sm:pt-6">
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

export { AuthLayout, AuthSwitchLine }
