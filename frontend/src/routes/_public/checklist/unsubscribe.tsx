import { useMutation } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { LeadsService } from "@/client"
import { LoadingButton } from "@/components/ui/loading-button"
import { apiErrorMessage } from "@/hooks/queries/useBetaProgramQueries"
import { i18next } from "@/i18n"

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
      { title: i18next.t("guides:checklist.unsubscribe.metaTitle") },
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
  const { t } = useTranslation("guides")
  const { token } = Route.useSearch()
  const unsubscribe = useMutation({
    mutationFn: (value: string) =>
      LeadsService.unsubscribeLead({ requestBody: { token: value } }),
  })

  return (
    <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
      <h1 className="text-2xl font-bold">{t("checklist.unsubscribe.title")}</h1>
      {unsubscribe.isSuccess ? (
        <output className="block" data-testid="unsubscribe-success">
          {t("checklist.unsubscribe.done")}
        </output>
      ) : (
        <>
          <p className="text-muted-foreground">
            {t("checklist.unsubscribe.body")}
          </p>
          <LoadingButton
            loading={unsubscribe.isPending}
            disabled={!token}
            onClick={() => token && unsubscribe.mutate(token)}
          >
            {t("checklist.unsubscribe.button")}
          </LoadingButton>
          {(unsubscribe.isError || !token) && (
            <p role="alert" className="text-sm text-destructive">
              {token
                ? apiErrorMessage(
                    unsubscribe.error,
                    t("checklist.unsubscribe.invalid"),
                  )
                : t("checklist.unsubscribe.incomplete")}
            </p>
          )}
        </>
      )}
    </div>
  )
}
