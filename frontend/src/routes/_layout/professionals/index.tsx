/**
 * Professionals List Page
 * Browse the verified professional directory
 */

import { createFileRoute } from "@tanstack/react-router"
import { UserCheck } from "lucide-react"
import { useTranslation } from "react-i18next"
import { requireFeature } from "@/common/utils/featureGuard"
import { ProfessionalList } from "@/components/Professionals"
import { i18next } from "@/i18n"
import {
  PROFESSIONAL_TYPE_LABELS,
  type ProfessionalType,
} from "@/models/professional"

interface IProfessionalsSearch {
  /** Pre-selects the type filter, e.g. from a calculator result. */
  type?: ProfessionalType
}

/** Keep `type` only when it names a known professional type. */
function validateSearch(search: Record<string, unknown>): IProfessionalsSearch {
  const { type } = search
  return typeof type === "string" && type in PROFESSIONAL_TYPE_LABELS
    ? { type: type as ProfessionalType }
    : {}
}

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/professionals/")({
  component: ProfessionalsPage,
  beforeLoad: requireFeature("professionals"),
  validateSearch,
  head: () => ({
    meta: [{ title: i18next.t("professionals:pageTitle.list") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Professionals listing page. */
function ProfessionalsPage() {
  const { type } = Route.useSearch()
  const { t } = useTranslation("professionals")
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <UserCheck className="h-6 w-6" />
          {t("page.title")}
        </h1>
        <p className="text-muted-foreground">{t("page.subtitle")}</p>
      </div>

      {/* List */}
      <ProfessionalList initialType={type} />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default ProfessionalsPage
