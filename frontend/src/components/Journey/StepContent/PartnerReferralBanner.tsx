/**
 * Partner Referral Banner
 * Reusable inline referral card for contextual partner recommendations
 */

import { ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"

interface IProps {
  partnerName: string
  description: string
  ctaLabel: string
  href: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Plain bordered row that contextually recommends a partner service. */
function PartnerReferralBanner({
  partnerName,
  description,
  ctaLabel,
  href,
}: Readonly<IProps>) {
  const { t } = useTranslation("stepTools")
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{t("partner.tip")}</span>{" "}
        {description}
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("partner.visit", { name: partnerName })}
        className="inline-flex shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
      >
        {ctaLabel}
        <ExternalLink aria-hidden="true" className="h-4 w-4 text-primary" />
      </a>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PartnerReferralBanner }
