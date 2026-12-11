import { Gift } from "lucide-react"
import { type FormEvent, useState } from "react"
import { useTranslation } from "react-i18next"

import { formatDate } from "@/common/utils/formatters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LoadingButton } from "@/components/ui/loading-button"
import {
  apiErrorMessage,
  useRedeemPassCode,
} from "@/hooks/queries/useBetaProgramQueries"

/******************************************************************************
                              Components
******************************************************************************/

/** Redeem an admin-issued beta code for a free pass (#320). */
function RedeemCodeCard() {
  const { t } = useTranslation("settings")
  const [code, setCode] = useState("")
  const redeem = useRedeemPassCode()

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!code.trim()) return
    redeem.mutate(code.trim())
  }

  return (
    <Card data-testid="redeem-code-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Gift className="h-4 w-4" aria-hidden />
          {t("beta.redeem.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {redeem.isSuccess ? (
          <output className="block" data-testid="redeem-success">
            {redeem.data.pass_expires_at
              ? t("beta.redeem.successUntil", {
                  date: formatDate(redeem.data.pass_expires_at),
                })
              : t("beta.redeem.success")}
          </output>
        ) : (
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="redeem-code">{t("beta.redeem.codeLabel")}</Label>
              <Input
                id="redeem-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="BETA-XXXX-XXXX"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={64}
              />
            </div>
            <LoadingButton
              type="submit"
              loading={redeem.isPending}
              disabled={!code.trim()}
            >
              {t("beta.redeem.submit")}
            </LoadingButton>
          </form>
        )}
        {redeem.isError && (
          <p
            role="alert"
            className="mt-2 text-sm text-destructive"
            data-testid="redeem-error"
          >
            {apiErrorMessage(redeem.error, t("beta.redeem.error"))}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RedeemCodeCard }
