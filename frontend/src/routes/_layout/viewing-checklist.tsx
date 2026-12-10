import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { hasPaidAccess } from "@/common/constants/passes"
import {
  AccessCheckError,
  PassPaywall,
  PassUnlockPanel,
} from "@/components/Pricing"
import { CreateViewingDialog } from "@/components/ViewingChecklist/CreateViewingDialog"
import { DEFAULT_CHECKLIST } from "@/components/ViewingChecklist/checklistTemplate"
import { ViewingDetail } from "@/components/ViewingChecklist/ViewingDetail"
import { ViewingList } from "@/components/ViewingChecklist/ViewingList"
import {
  useCreateViewing,
  useDeleteViewing,
  useUpdateViewing,
} from "@/hooks/mutations/useViewingMutations"
import { useViewing, useViewings } from "@/hooks/queries/useViewingQueries"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import type { PropertyViewingUpdate } from "@/models/viewing"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/viewing-checklist")({
  component: GatedViewingChecklistPage,
  validateSearch: (search: Record<string, unknown>) => ({
    viewingId:
      typeof search.viewingId === "string" ? search.viewingId : undefined,
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

const UNLOCK_FEATURES = [
  "Tick off checklist items and add notes",
  "Record new viewings",
]

/** Without a pass, saved viewings stay readable and deletable (#312). */
function ReadOnlyNotice() {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Your viewings are read-only without the HeimPath Pass. You can still
        open, print and delete them.
      </p>
      <PassUnlockPanel features={UNLOCK_FEATURES} />
    </div>
  )
}

function DetailView(
  props: Readonly<{ viewingId: string; onBack: () => void; readOnly: boolean }>,
) {
  const { viewingId, onBack, readOnly } = props
  const { data: viewing, isLoading, isError } = useViewing(viewingId)
  const updateViewing = useUpdateViewing()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (isError || !viewing) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
        <p className="text-muted-foreground">
          Viewing not found or failed to load.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
        >
          ← Back to list
        </button>
      </div>
    )
  }

  return (
    <ViewingDetail
      viewing={viewing}
      isSaving={updateViewing.isPending}
      onBack={onBack}
      readOnly={readOnly}
      notice={readOnly ? <ReadOnlyNotice /> : undefined}
      onUpdate={(updates: PropertyViewingUpdate) =>
        updateViewing.mutate({ id: viewingId, updates })
      }
    />
  )
}

/** Default component. Property viewing checklist page — list or detail view. */
function ViewingChecklistPage(props: Readonly<{ readOnly?: boolean }>) {
  const { readOnly = false } = props
  const navigate = useNavigate()
  const { viewingId } = Route.useSearch()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const { data: list, isLoading } = useViewings()
  const createViewing = useCreateViewing()
  const updateViewing = useUpdateViewing()
  const deleteViewing = useDeleteViewing()

  const [dialogOpen, setDialogOpen] = useState(false)

  const goToDetail = (id: string) =>
    void navigate({
      to: "/viewing-checklist",
      search: (prev) => ({ ...prev, viewingId: id }),
    })

  const goToList = () =>
    void navigate({
      to: "/viewing-checklist",
      search: (prev) => ({ ...prev, viewingId: undefined }),
    })

  const handleCreate = (address: string, viewedAt?: string) => {
    createViewing.mutate(
      { address, viewedAt },
      {
        onSuccess: (viewing) => {
          updateViewing.mutate(
            { id: viewing.id, updates: { checklistData: DEFAULT_CHECKLIST } },
            {
              onSuccess: () => {
                setDialogOpen(false)
                goToDetail(viewing.id)
                showSuccessToast("Viewing created")
              },
              onError: () => showErrorToast("Failed to initialise checklist"),
            },
          )
        },
        onError: () => showErrorToast("Failed to create viewing"),
      },
    )
  }

  const handleDelete = (id: string) => {
    deleteViewing.mutate(id, {
      onSuccess: () => {
        showSuccessToast("Viewing deleted")
        if (viewingId === id) goToList()
      },
      onError: () => showErrorToast("Failed to delete viewing"),
    })
  }

  if (viewingId) {
    // key={viewingId} forces remount when navigating between viewings so that
    // localNotes in ViewingDetail resets to the new viewing's notes.
    return (
      <DetailView
        key={viewingId}
        viewingId={viewingId}
        onBack={goToList}
        readOnly={readOnly}
      />
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        Loading…
      </div>
    )
  }

  const viewings = list?.data ?? []
  if (readOnly && viewings.length === 0) return <Paywall />

  return (
    <>
      <ViewingList
        notice={readOnly ? <ReadOnlyNotice /> : undefined}
        viewings={viewings}
        isDeleting={deleteViewing.isPending}
        onSelect={goToDetail}
        onCreate={readOnly ? undefined : () => setDialogOpen(true)}
        onDelete={handleDelete}
      />
      <CreateViewingDialog
        open={dialogOpen}
        isCreating={createViewing.isPending || updateViewing.isPending}
        onClose={() => setDialogOpen(false)}
        onCreate={handleCreate}
      />
    </>
  )
}

function Paywall() {
  return (
    <PassPaywall
      title="The viewing checklist comes with the HeimPath Pass"
      description="Check every property you visit with the same list and keep your notes in one place."
    />
  )
}

/**
 * ViewingChecklistPage for pass holders; without a pass, saved viewings are
 * read-only (view, print, delete) and new users see the paywall (#312).
 */
function GatedViewingChecklistPage() {
  const { user, userError } = useAuth()
  if (user === undefined && userError) return <AccessCheckError />
  // Wait for the user so pass holders never see the read-only view flash.
  if (user === undefined) return null
  return <ViewingChecklistPage readOnly={!hasPaidAccess(user)} />
}
