import { createFileRoute } from "@tanstack/react-router"

import { seoMeta } from "@/common/seo"
import { MortgageLandingIndex } from "@/components/Guides/MortgageLandingPage"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/_public/mortgages/")({
  component: MortgageLandingIndex,
  head: () =>
    seoMeta({
      title: i18next.t("learn:mortgages.metaTitle"),
      description: i18next.t("learn:mortgages.metaDescription"),
      path: "/mortgages",
      image: "mortgages",
    }),
})
