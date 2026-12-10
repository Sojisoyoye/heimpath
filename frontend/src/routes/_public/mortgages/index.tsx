import { createFileRoute } from "@tanstack/react-router"

import { seoMeta } from "@/common/seo"
import { MortgageLandingIndex } from "@/components/Guides/MortgageLandingPage"

export const Route = createFileRoute("/_public/mortgages/")({
  component: MortgageLandingIndex,
  head: () =>
    seoMeta({
      title: "German Mortgages for Expats - HeimPath",
      description:
        "Plain-English guides to German mortgages for expats: Blue Card financing, 110% loans, deposits and what banks check.",
      path: "/mortgages",
      image: "mortgages",
    }),
})
