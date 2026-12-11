import { createFileRoute, notFound } from "@tanstack/react-router"

import {
  getCityGuideBySlug,
  localizeCityGuide,
} from "@/common/constants/cityGuides"
import { ogImageKey, seoMeta } from "@/common/seo"
import NotFound from "@/components/Common/NotFound"
import {
  CityGuidePage,
  cityGuideDescription,
} from "@/components/Guides/CityGuidePage"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/guides/$city")({
  loader: ({ params }) => {
    const guide = getCityGuideBySlug(params.city)
    if (!guide) throw notFound()
    return guide
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {}
    const guide = localizeCityGuide(loaderData)
    return seoMeta({
      title: i18next.t("learn:guides.cityMetaTitle", { city: guide.name }),
      description: cityGuideDescription(guide),
      path: `/guides/${params.city}`,
      image: ogImageKey(`guide-${params.city}`, "guides"),
      ogType: "article",
    })
  },
  component: CityGuideRoute,
  notFoundComponent: () => <NotFound />,
})

/******************************************************************************
                              Components
******************************************************************************/

function CityGuideRoute() {
  const guide = Route.useLoaderData()
  return <CityGuidePage guide={guide} />
}
