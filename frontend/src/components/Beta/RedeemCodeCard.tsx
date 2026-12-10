import { Gift } from "lucide-react"
import { type FormEvent, useState } from "react"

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
          Have a beta code?
        </CardTitle>
      </CardHeader>
      <CardContent>
        {redeem.isSuccess ? (
          <output className="block" data-testid="redeem-success">
            Code redeemed. Your pass is active
            {redeem.data.pass_expires_at
              ? ` until ${formatDate(redeem.data.pass_expires_at)}`
              : ""}
            .
          </output>
        ) : (
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="redeem-code">Code</Label>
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
              Redeem
            </LoadingButton>
          </form>
        )}
        {redeem.isError && (
          <p
            role="alert"
            className="mt-2 text-sm text-destructive"
            data-testid="redeem-error"
          >
            {apiErrorMessage(
              redeem.error,
              "Something went wrong. Please try again.",
            )}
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
