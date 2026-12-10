import { useMutation } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Download } from "lucide-react"
import { useEffect } from "react"

import { LeadsService } from "@/client"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { Button } from "@/components/ui/button"
import { apiErrorMessage } from "@/hooks/queries/useBetaProgramQueries"
import { track } from "@/lib/analytics"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/checklist/confirm")({
  component: ConfirmPage,
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Confirm your email - HeimPath" },
      { name: "robots", content: "noindex" },
    ],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function ConfirmPage() {
  const { token } = Route.useSearch()
  const confirm = useMutation({
    mutationFn: (value: string) =>
      LeadsService.confirmLead({ requestBody: { token: value } }),
  })
  const { mutate } = confirm

  useEffect(() => {
    if (token) mutate(token)
  }, [token, mutate])

  return (
    <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
      {confirm.isSuccess ? (
        <>
          <h1 className="text-2xl font-bold">Your checklist is ready</h1>
          <p className="text-muted-foreground">
            We also emailed you the link. Thanks for confirming.
          </p>
          <Button asChild size="lg">
            <a
              href={confirm.data.download_url}
              download
              data-testid="checklist-download"
              onClick={() => track(ANALYTICS_EVENTS.leadMagnetDownloaded)}
            >
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Download the checklist (PDF)
            </a>
          </Button>
          <p className="text-sm">
            Found a flat?{" "}
            <Link to="/evaluate" className="underline underline-offset-4">
              Check its numbers and red flags
            </Link>
          </p>
        </>
      ) : confirm.isError || !token ? (
        <>
          <h1 className="text-2xl font-bold">This link doesn't work</h1>
          <p className="text-muted-foreground" data-testid="confirm-error">
            {token
              ? apiErrorMessage(
                  confirm.error,
                  "Please request the checklist again.",
                )
              : "The link is incomplete. Please request the checklist again."}
          </p>
          <Button asChild variant="outline">
            <Link to="/checklist">Request the checklist</Link>
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground">Confirming your email…</p>
      )}
    </div>
  )
}
