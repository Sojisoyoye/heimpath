import { Copy, Trash2 } from "lucide-react"
import { type FormEvent, useState } from "react"

import type { PassCodeRow } from "@/client"
import { formatDate } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LoadingButton } from "@/components/ui/loading-button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  apiErrorMessage,
  type PassCodeState,
  useAdminPassCodes,
  useCreatePassCodes,
  useRevokePassCode,
} from "@/hooks/queries/useBetaProgramQueries"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Components
******************************************************************************/

/** Create codes in a batch and show the new ones for copying. */
function CreateCodesForm() {
  const create = useCreatePassCodes()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [count, setCount] = useState(10)
  const [months, setMonths] = useState(6)
  const [source, setSource] = useState("")
  const [expiresOn, setExpiresOn] = useState("")
  const [created, setCreated] = useState<PassCodeRow[]>([])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      {
        count,
        duration_months: months,
        source: source.trim() || undefined,
        expires_at: expiresOn
          ? new Date(`${expiresOn}T23:59:59`).toISOString()
          : undefined,
      },
      {
        onSuccess: (rows) => {
          setCreated(rows)
          showSuccessToast(`${rows.length} codes created`)
        },
        onError: (err) =>
          showErrorToast(apiErrorMessage(err, "Could not create codes")),
      },
    )
  }

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(created.map((c) => c.code).join("\n"))
      showSuccessToast("Codes copied")
    } catch {
      showErrorToast("Copy failed; select the codes by hand")
    }
  }

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <form
        onSubmit={onSubmit}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      >
        <div className="space-y-1.5">
          <Label htmlFor="codes-count">Number of codes</Label>
          <Input
            id="codes-count"
            type="number"
            min={1}
            max={200}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="codes-months">Free months</Label>
          <Input
            id="codes-months"
            type="number"
            min={1}
            max={24}
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="codes-source">Source</Label>
          <Input
            id="codes-source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="e.g. reddit"
            maxLength={100}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="codes-expiry">Redeem by (optional)</Label>
          <Input
            id="codes-expiry"
            type="date"
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
          />
        </div>
        <LoadingButton type="submit" loading={create.isPending}>
          Create codes
        </LoadingButton>
      </form>
      {created.length > 0 && (
        <div className="space-y-2" data-testid="created-codes">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">New codes</p>
            <Button variant="outline" size="sm" onClick={copyAll}>
              <Copy className="mr-2 h-4 w-4" aria-hidden />
              Copy all
            </Button>
          </div>
          <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-sm">
            {created.map((c) => c.code).join("\n")}
          </pre>
        </div>
      )}
    </div>
  )
}

/** Code list with status filter and revoke for unused codes. */
function BetaCodesAdmin() {
  const [state, setState] = useState<PassCodeState>("all")
  const { data: codes, isLoading } = useAdminPassCodes(state)
  const revoke = useRevokePassCode()

  return (
    <div className="space-y-6">
      <CreateCodesForm />
      <div className="flex gap-2">
        {(["all", "unused", "redeemed"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={state === value ? "default" : "outline"}
            onClick={() => setState(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </Button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Months</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Redeem by</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6}>Loading…</TableCell>
              </TableRow>
            )}
            {codes?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  No codes yet.
                </TableCell>
              </TableRow>
            )}
            {codes?.map((code) => (
              <TableRow key={code.id}>
                <TableCell className="font-mono">{code.code}</TableCell>
                <TableCell>{code.duration_months}</TableCell>
                <TableCell>{code.source ?? "–"}</TableCell>
                <TableCell>
                  {code.expires_at ? formatDate(code.expires_at) : "–"}
                </TableCell>
                <TableCell>
                  {code.redeemed_at ? (
                    <Badge variant="secondary">
                      Redeemed {formatDate(code.redeemed_at)}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Unused</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {!code.redeemed_at && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${code.code}`}
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate(code.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default BetaCodesAdmin
