import { createFileRoute } from "@tanstack/react-router"

import { seoMeta } from "@/common/seo"
import { CityGuidesIndexPage } from "@/components/Guides/CityGuidesIndexPage"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/_public/guides/")({
  component: CityGuidesIndexPage,
  head: () =>
    seoMeta({
      title: i18next.t("learn:guides.metaTitle"),
      description: i18next.t("learn:guides.metaDescription"),
      path: "/guides",
      image: "guides",
    }),
})
