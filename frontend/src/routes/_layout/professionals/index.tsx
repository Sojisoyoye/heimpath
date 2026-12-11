/**
 * Professionals List Page
 * Browse the verified professional directory
 */

import { createFileRoute } from "@tanstack/react-router"
import { UserCheck } from "lucide-react"
import { requireFeature } from "@/common/utils/featureGuard"
import { ProfessionalList } from "@/components/Professionals"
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
    meta: [{ title: "Professional Directory - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Professionals listing page. */
function ProfessionalsPage() {
  const { type } = Route.useSearch()
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <UserCheck className="h-6 w-6" />
          Professional Directory
        </h1>
        <p className="text-muted-foreground">
          Find verified bilingual professionals to help with your property
          purchase in Germany
        </p>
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
