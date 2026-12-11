import { useMutation } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Download } from "lucide-react"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"

import { LeadsService } from "@/client"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { Button } from "@/components/ui/button"
import { apiErrorMessage } from "@/hooks/queries/useBetaProgramQueries"
import { i18next } from "@/i18n"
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
      { title: i18next.t("guides:checklist.confirm.metaTitle") },
      { name: "robots", content: "noindex" },
    ],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function ConfirmPage() {
  const { t } = useTranslation("guides")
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
          <h1 className="text-2xl font-bold">
            {t("checklist.confirm.readyTitle")}
          </h1>
          <p className="text-muted-foreground">
            {t("checklist.confirm.readyBody")}
          </p>
          <Button asChild size="lg">
            <a
              href={confirm.data.download_url}
              download
              data-testid="checklist-download"
              onClick={() => track(ANALYTICS_EVENTS.leadMagnetDownloaded)}
            >
              <Download className="mr-2 h-4 w-4" aria-hidden />
              {t("checklist.confirm.download")}
            </a>
          </Button>
          <p className="text-sm">
            {t("checklist.confirm.foundFlat")}{" "}
            <Link to="/evaluate" className="underline underline-offset-4">
              {t("checklist.confirm.evaluate")}
            </Link>
          </p>
        </>
      ) : confirm.isError || !token ? (
        <>
          <h1 className="text-2xl font-bold">
            {t("checklist.confirm.brokenTitle")}
          </h1>
          <p className="text-muted-foreground" data-testid="confirm-error">
            {token
              ? apiErrorMessage(
                  confirm.error,
                  t("checklist.confirm.requestAgain"),
                )
              : t("checklist.confirm.incomplete")}
          </p>
          <Button asChild variant="outline">
            <Link to="/checklist">{t("checklist.confirm.requestButton")}</Link>
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground">
          {t("checklist.confirm.confirming")}
        </p>
      )}
    </div>
  )
}
