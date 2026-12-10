/**
 * Partner card shown under calculator results (task #314).
 *
 * Renders nothing unless the partner module is on and a partner for the
 * category is enabled (see common/constants/partners.ts). Labelled as an ad
 * ("Anzeige") as UWG §5a(4) and §6 DDG require for commercial content.
 */

import { ExternalLink } from "lucide-react"

import { PartnersService } from "@/client"
import type { AnalyticsAffiliatePartner } from "@/common/constants/analyticsEvents"
import {
  ANALYTICS_AFFILIATE_PLACEMENTS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { FEATURES } from "@/common/constants/features"
import {
  buildPartnerUrl,
  type IPartner,
  type PartnerCalculator,
  type PartnerCategory,
  parseEnabledPartners,
  partnerFor,
  partnerHeading,
} from "@/common/constants/partners"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  category: PartnerCategory
  calculator: PartnerCalculator
  /** Loan amount or budget from the result, used in the heading. */
  amount?: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const ENABLED_PARTNERS = parseEnabledPartners(
  import.meta.env.VITE_PARTNERS_ENABLED,
)

/******************************************************************************
                              Functions
******************************************************************************/

function logClick(partner: IPartner, calculator: PartnerCalculator): void {
  track(ANALYTICS_EVENTS.affiliateClicked, {
    partner: partner.id as AnalyticsAffiliatePartner,
    placement: ANALYTICS_AFFILIATE_PLACEMENTS.calculatorResult,
  })
  PartnersService.logPartnerClick({
    requestBody: {
      partner: partner.id,
      category: partner.category,
      placement: ANALYTICS_AFFILIATE_PLACEMENTS.calculatorResult,
      calculator,
    },
  }).catch(() => {
    // The click log is best effort; the link has already opened.
  })
}

/******************************************************************************
                              Components
******************************************************************************/

function PartnerCta(props: Readonly<IProps>) {
  const { category, calculator, amount } = props
  const partner = partnerFor(category, ENABLED_PARTNERS, FEATURES.partnerCtas)
  if (!partner) return null

  const href = buildPartnerUrl(partner, calculator)

  return (
    <aside
      aria-label={`Ad: ${partner.name}`}
      data-testid="partner-cta"
      data-partner={partner.id}
      className="rounded-lg border border-border bg-background p-4 text-sm text-foreground"
    >
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Anzeige · Partner
      </p>
      <p className="font-semibold text-foreground">
        {partnerHeading(category, amount)}
      </p>
      <p className="mt-1 text-muted-foreground">{partner.pitch}</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <a
          href={href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={() => logClick(partner, calculator)}
        >
          Check with {partner.name}
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        HeimPath may receive a commission if you use this partner. The figures
        above are calculated the same way either way.
      </p>
    </aside>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PartnerCta }
