/**
 * Unlock Report
 * In place of the pass-only parts of the result (task #312, redesign §4.6
 * "Unlock panel"): a hairline list of what the full report adds and the one
 * teal button for unpaid users. No boxed panel.
 */

import { Link } from "@tanstack/react-router"
import { Lock } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { formatPassPrice, PASS_FALLBACK } from "@/common/constants/passes"
import { passLaunchNote, passOffer } from "@/common/utils/passCopy"
import { Button } from "@/components/ui/button"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { isLoggedIn } from "@/hooks/useAuth"
import type { EvaluateT } from "./translate"

interface IProps {
  /** Red flags left out of the free result. */
  hiddenFlags: number
  /** "How the €89 adds up" */
  breakdownTitle: string
  years: number
  isOwnerOccupier: boolean
}

/******************************************************************************
                              Functions
******************************************************************************/

function lockedItems(
  props: IProps,
  t: EvaluateT,
): { text: string; testId?: string }[] {
  const { hiddenFlags, breakdownTitle, years, isOwnerOccupier } = props
  const items = [
    hiddenFlags > 0 && {
      text: t("paywall.moreThings", { count: hiddenFlags }),
      testId: "hidden-red-flags",
    },
    { text: breakdownTitle },
    !isOwnerOccupier && {
      text: t("paywall.yearView", { years }),
    },
    { text: t("paywall.savePdfShare") },
    { text: t("paywall.exposeEmail") },
  ]
  return items.filter(Boolean) as { text: string; testId?: string }[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Grey placeholder rows in the shape of the locked ledger. */
function PlaceholderRows() {
  return (
    <div aria-hidden="true" className="mt-4 select-none space-y-0 blur-[3px]">
      {[64, 48, 56].map((w) => (
        <div key={w} className="flex justify-between border-b py-2.5">
          <span
            className="h-3 rounded-sm bg-muted"
            style={{ width: `${w}%` }}
          />
          <span className="h-3 w-16 rounded-sm bg-muted" />
        </div>
      ))}
    </div>
  )
}

/** Default component. What the pass adds, and how to get it. */
function UnlockReport(props: IProps) {
  const { t } = useTranslation("evaluate")
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const unlockText = t("paywall.unlock", {
    price: formatPassPrice(pass.price_eur_cents),
  })
  const launchNote = passLaunchNote(pass)
  // Read the auth cookie after mount so prerendered markup hydrates cleanly.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])

  return (
    <section
      id="evaluation-unlock"
      className="mt-12 scroll-mt-20 sm:mt-14"
      data-testid="pass-unlock-panel"
    >
      <h2 className="text-xl font-semibold tracking-[-0.01em]">
        {t("paywall.heading")}
      </h2>
      <ul className="mt-4 border-t">
        {lockedItems(props, t).map((item) => (
          <li
            key={item.text}
            data-testid={item.testId}
            className="flex items-center gap-2.5 border-b py-3 text-muted-foreground"
          >
            <Lock aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
            {item.text}
          </li>
        ))}
      </ul>
      <PlaceholderRows />
      <div className="mt-6">
        <Button size="lg" asChild data-primary-cta="">
          {loggedIn ? (
            <Link to="/settings" search={{ tab: "plan" }}>
              {unlockText}
            </Link>
          ) : (
            <Link to="/pricing">{unlockText}</Link>
          )}
        </Button>
        <p className="mt-2 text-[13px] text-ink-3">
          {t("paywall.oneTime", { offer: passOffer(pass) })}
          {launchNote && ` ${launchNote}`}
        </p>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { UnlockReport }
