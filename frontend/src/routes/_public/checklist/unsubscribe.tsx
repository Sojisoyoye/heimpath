import { useMutation } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { LeadsService } from "@/client"
import { LoadingButton } from "@/components/ui/loading-button"
import { apiErrorMessage } from "@/hooks/queries/useBetaProgramQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/checklist/unsubscribe")({
  component: UnsubscribePage,
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Unsubscribe - HeimPath" },
      { name: "robots", content: "noindex" },
    ],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Unsubscribe needs a click: link scanners in mail clients open links
 * automatically and must not unsubscribe anyone.
 */
function UnsubscribePage() {
  const { token } = Route.useSearch()
  const unsubscribe = useMutation({
    mutationFn: (value: string) =>
      LeadsService.unsubscribeLead({ requestBody: { token: value } }),
  })

  return (
    <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
      <h1 className="text-2xl font-bold">Unsubscribe from HeimPath tips</h1>
      {unsubscribe.isSuccess ? (
        <output className="block" data-testid="unsubscribe-success">
          You're unsubscribed. We won't email you tips again.
        </output>
      ) : (
        <>
          <p className="text-muted-foreground">
            You'll stop getting emails with buying tips. Your account emails, if
            you have an account, are not affected.
          </p>
          <LoadingButton
            loading={unsubscribe.isPending}
            disabled={!token}
            onClick={() => token && unsubscribe.mutate(token)}
          >
            Unsubscribe
          </LoadingButton>
          {(unsubscribe.isError || !token) && (
            <p role="alert" className="text-sm text-destructive">
              {token
                ? apiErrorMessage(unsubscribe.error, "This link is invalid.")
                : "The link is incomplete."}
            </p>
          )}
        </>
      )}
    </div>
  )
}
