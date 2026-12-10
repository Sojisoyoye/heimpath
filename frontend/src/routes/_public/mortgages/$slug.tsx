import { createFileRoute, notFound } from "@tanstack/react-router"

import { getMortgageLandingPage } from "@/common/constants/mortgageLandingPages"
import { ogImageKey, seoMeta } from "@/common/seo"
import NotFound from "@/components/Common/NotFound"
import { MortgageLandingPage } from "@/components/Guides/MortgageLandingPage"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/mortgages/$slug")({
  loader: ({ params }) => {
    const page = getMortgageLandingPage(params.slug)
    if (!page) throw notFound()
    return page
  },
  head: ({ loaderData, params }) =>
    loaderData
      ? seoMeta({
          title: loaderData.metaTitle,
          description: loaderData.metaDescription,
          path: `/mortgages/${params.slug}`,
          image: ogImageKey(`mortgage-${params.slug}`, "mortgages"),
          ogType: "article",
        })
      : {},
  component: MortgageLandingRoute,
  notFoundComponent: () => <NotFound />,
})

/******************************************************************************
                              Components
******************************************************************************/

function MortgageLandingRoute() {
  const page = Route.useLoaderData()
  return <MortgageLandingPage page={page} />
}
