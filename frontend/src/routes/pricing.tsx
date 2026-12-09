import { createFileRoute } from "@tanstack/react-router"

import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { seoMeta } from "@/common/seo"
import { PricingPage } from "@/components/Landing/PricingPage"
import { track } from "@/lib/analytics"

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
  onEnter: () => track(ANALYTICS_EVENTS.pricingViewed),
  head: () => ({
    ...seoMeta({
      title:
        "Pricing — HeimPath | English Guide for Buying Property in Germany",
      path: "/pricing",
    }),
  }),
})
