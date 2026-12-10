/**
 * Journeys List Page
 * Displays all user journeys
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { hasPaidAccess } from "@/common/constants/passes"
import { DeleteJourneyDialog, JourneyList } from "@/components/Journey"
import {
  useDeletePlan,
  usePlanUnlockFeatures,
} from "@/components/Journey/usePlanActions"
import {
  AccessCheckError,
  PassPaywall,
  PassUnlockPanel,
} from "@/components/Pricing"
import { Button } from "@/components/ui/button"
import { useJourneys } from "@/hooks/queries"
import useAuth from "@/hooks/useAuth"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/")({
  component: GatedJourneysPage,
  head: () => ({
    meta: [{ title: i18next.t("plan:pageTitle.list") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

const H1 =
  "text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]"

/** Default component. Journeys list page; read-only without a pass (#312). */
function JourneysPage(props: Readonly<{ readOnly?: boolean }>) {
  const { readOnly = false } = props
  const { t } = useTranslation("plan")
  const { data: journeys = [], isLoading, error } = useJourneys()
  const { deletePlan, isPending } = useDeletePlan()
  const unlockFeatures = usePlanUnlockFeatures()
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const handleDeleteConfirm = () => {
    if (!deleteId) return
    deletePlan(deleteId, () => setDeleteId(null))
  }

  if (readOnly && !isLoading && !error && journeys.length === 0) {
    return (
      <PassPaywall
        title={t("paywall.title")}
        description={t("paywall.description")}
      />
    )
  }

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="mb-5 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
        <div>
          <h1 className={H1}>{t("list.title")}</h1>
          <p className="mt-1.5 text-muted-foreground">{t("list.subtitle")}</p>
        </div>
        {!readOnly && (
          <Button
            asChild
            size="lg"
            className="h-12 w-full px-4 text-[15px] md:h-10 md:w-auto md:text-sm"
            data-primary-cta
          >
            <Link to="/journeys/new">{t("list.start")}</Link>
          </Button>
        )}
      </div>

      {readOnly && (
        <div className="mb-8 space-y-3" data-testid="journeys-read-only">
          <p className="text-sm text-muted-foreground">{t("list.readOnly")}</p>
          <PassUnlockPanel features={unlockFeatures} />
        </div>
      )}

      {error ? (
        <p className="border-t pt-5 text-destructive" role="alert">
          {t("list.loadError")}
        </p>
      ) : (
        <JourneyList
          journeys={journeys}
          isLoading={isLoading}
          onDelete={setDeleteId}
        />
      )}

      <DeleteJourneyDialog
        open={deleteId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null)
        }}
        onConfirm={handleDeleteConfirm}
        isPending={isPending}
      />
    </div>
  )
}

/**
 * JourneysPage for pass holders; without a pass, existing journeys are
 * read-only (view, delete) and new users see the paywall (#312).
 */
function GatedJourneysPage() {
  const { user, userError } = useAuth()
  if (user === undefined && userError) return <AccessCheckError />
  // Wait for the user so pass holders never see the read-only view flash.
  if (user === undefined) return null
  return <JourneysPage readOnly={!hasPaidAccess(user)} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default JourneysPage
