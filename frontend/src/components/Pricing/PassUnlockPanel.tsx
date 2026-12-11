/**
 * Pass Unlock Panel
 * Compact prompt in place of locked pass features (task #312, audit §5 Q2).
 * Show at most one per screen: it is the screen's only call to action.
 */

import { Link } from "@tanstack/react-router"
import { Lock } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { PASS_FALLBACK } from "@/common/constants/passes"
import { cn } from "@/common/utils"
import { passLaunchNote, passOffer } from "@/common/utils/passCopy"
import { Button } from "@/components/ui/button"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { isLoggedIn } from "@/hooks/useAuth"

interface IProps {
  /** What the pass adds here, one short line each. */
  features: string[]
  className?: string
}

/** Default component. "Unlock with the HeimPath Pass – €89 for 12 months". */
function PassUnlockPanel(props: Readonly<IProps>) {
  const { features, className } = props
  const { t } = useTranslation("pricing")
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const launchNote = passLaunchNote(pass)
  // Read the auth cookie after mount so prerendered markup hydrates cleanly.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])

  return (
    <div
      className={cn("rounded-lg border bg-muted/40 p-4", className)}
      data-testid="pass-unlock-panel"
    >
      <p className="flex items-start gap-2 text-sm font-semibold">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t("unlock.title", { offer: passOffer(pass) })}</span>
      </p>
      {launchNote && (
        <p className="mt-1 pl-6 text-sm text-muted-foreground">{launchNote}</p>
      )}
      <ul className="mt-2 list-disc space-y-0.5 pl-10 text-sm text-muted-foreground">
        {features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      <Button size="sm" className="mt-3 w-full" asChild>
        {loggedIn ? (
          <Link to="/settings" search={{ tab: "plan" }}>
            {t("unlock.cta")}
          </Link>
        ) : (
          <Link to="/pricing">{t("unlock.cta")}</Link>
        )}
      </Button>
    </div>
  )
}

export { PassUnlockPanel }
