import { createFileRoute } from "@tanstack/react-router"

import { seoMeta } from "@/common/seo"
import LandingPage from "@/components/Landing/LandingPage"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/")({
  component: LandingPage,
  head: () => ({
    ...seoMeta({
      title: i18next.t("landing:meta.title"),
      description: i18next.t("landing:meta.description"),
      path: "/",
    }),
  }),
})
