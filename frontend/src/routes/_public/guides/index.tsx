import { createFileRoute } from "@tanstack/react-router"

import { seoMeta } from "@/common/seo"
import { CityGuidesIndexPage } from "@/components/Guides/CityGuidesIndexPage"

export const Route = createFileRoute("/_public/guides/")({
  component: CityGuidesIndexPage,
  head: () =>
    seoMeta({
      title: "City Guides for Buying Property in Germany - HeimPath",
      description:
        "Buying a flat in Berlin, Munich, Hamburg, Frankfurt, Cologne, Düsseldorf, Stuttgart or Leipzig: prices per m², transfer tax, rent cap and neighbourhoods in English.",
      path: "/guides",
      image: "guides",
    }),
})
