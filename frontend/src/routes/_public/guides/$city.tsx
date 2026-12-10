import { createFileRoute, notFound } from "@tanstack/react-router"

import { getCityGuideBySlug } from "@/common/constants/cityGuides"
import { ogImageKey, seoMeta } from "@/common/seo"
import NotFound from "@/components/Common/NotFound"
import {
  CityGuidePage,
  cityGuideDescription,
} from "@/components/Guides/CityGuidePage"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/guides/$city")({
  loader: ({ params }) => {
    const guide = getCityGuideBySlug(params.city)
    if (!guide) throw notFound()
    return guide
  },
  head: ({ loaderData, params }) =>
    loaderData
      ? seoMeta({
          title: `Buying Property in ${loaderData.name} as an Expat (2026 Guide) - HeimPath`,
          description: cityGuideDescription(loaderData),
          path: `/guides/${params.city}`,
          image: ogImageKey(`guide-${params.city}`, "guides"),
          ogType: "article",
        })
      : {},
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
