/**
 * Professional Detail Page
 * Displays full profile with reviews
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { requireFeature } from "@/common/utils/featureGuard"
import { ProfessionalDetail } from "@/components/Professionals"
import { useProfessional } from "@/hooks/queries"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/professionals/$professionalId")({
  component: ProfessionalDetailPage,
  beforeLoad: requireFeature("professionals"),
  head: () => ({
    meta: [{ title: i18next.t("professionals:pageTitle.detail") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Professional detail page. */
function ProfessionalDetailPage() {
  const { professionalId } = Route.useParams()
  const { t } = useTranslation("professionals")

  const {
    data: professional,
    isLoading,
    error,
  } = useProfessional(professionalId)

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {t("page.loadErrorTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("page.loadErrorBody")}
          </p>
        </div>
      </div>
    )
  }

  if (isLoading || !professional) {
    return <ProfessionalDetail professional={null} isLoading />
  }

  return <ProfessionalDetail professional={professional} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default ProfessionalDetailPage
