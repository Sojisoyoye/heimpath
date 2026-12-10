import { createFileRoute } from "@tanstack/react-router"

import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { PASS_FALLBACK } from "@/common/constants/passes"
import { seoMeta } from "@/common/seo"
import { passOffer } from "@/common/utils/passCopy"
import { PricingPage } from "@/components/Landing/PricingPage"
import { i18next } from "@/i18n"
import { track } from "@/lib/analytics"

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
  onEnter: () => track(ANALYTICS_EVENTS.pricingViewed),
  head: () => ({
    ...seoMeta({
      title: i18next.t("pricing:meta.title"),
      description: i18next.t("pricing:meta.description", {
        offer: passOffer(PASS_FALLBACK),
      }),
      path: "/pricing",
    }),
  }),
})
