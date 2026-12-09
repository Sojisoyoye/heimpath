/**
 * Import Listing Dialog
 * The user pastes the listing text (or uploads the exposé PDF) and we fill the
 * form from it. HeimPath never fetches portal pages itself; the content is
 * processed once and not stored.
 */

import { Link } from "@tanstack/react-router"
import { FileUp, Loader2, Sparkles } from "lucide-react"
import { useState } from "react"

import { ApiError } from "@/client"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import type { ListingExtraction } from "@/models/propertyEvaluation"
import { refreshEntitlementsOnPaymentRequired } from "@/query/client"
import { CalculatorService } from "@/services/CalculatorService"

interface IProps {
  onImported: (extraction: ListingExtraction, listingUrl: string) => void
}

const MAX_PDF_MB = 10

/** Turn an API error into a short message for the dialog. */
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | undefined)?.detail
    if (typeof detail === "string") return detail
    if (err.status === 429) return "Too many imports. Please try again later."
  }
  return "We couldn't read this listing. You can still fill in the form by hand."
}

/** Default component. Paste-or-upload listing import. */
function ImportListingDialog(props: IProps) {
  const { onImported } = props
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<"text" | "pdf">("text")
  const [listingUrl, setListingUrl] = useState("")
  const [text, setText] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 402: the pass ended (or was refunded) since the page loaded.
  const [needsPass, setNeedsPass] = useState(false)

  const canSubmit =
    !isLoading && (tab === "text" ? text.trim().length > 0 : file !== null)

  const handleSubmit = async () => {
    setError(null)
    setNeedsPass(false)
    if (tab === "pdf" && file && file.size > MAX_PDF_MB * 1024 * 1024) {
      setError(`The PDF is larger than ${MAX_PDF_MB} MB.`)
      return
    }
    setIsLoading(true)
    try {
      const extraction =
        tab === "text"
          ? await CalculatorService.importListingFromText(text)
          : await CalculatorService.importListingFromPdf(file as File)
      onImported(extraction, listingUrl.trim())
      setOpen(false)
      setText("")
      setFile(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        refreshEntitlementsOnPaymentRequired(err)
        setNeedsPass(true)
        return
      }
      setError(errorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="gap-2"
          data-testid="import-listing-button"
        >
          <Sparkles className="h-4 w-4" />
          Import from listing
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import a listing</DialogTitle>
          <DialogDescription>
            Copy the listing page (Ctrl+A, Ctrl+C) from ImmoScout24, Immowelt or
            another portal and paste it below, or upload the agent's exposé PDF.
            We fill in what the listing states. Please check the values
            afterwards. Nothing is stored.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="importListingUrl">Listing link (optional)</Label>
          <Input
            id="importListingUrl"
            placeholder="https://www.immobilienscout24.de/expose/123456789"
            value={listingUrl}
            onChange={(e) => setListingUrl(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Kept for your exposé request email. We don't open the link.
          </p>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "text" | "pdf")}>
          <TabsList className="w-full">
            <TabsTrigger value="text" className="flex-1">
              Paste listing text
            </TabsTrigger>
            <TabsTrigger value="pdf" className="flex-1">
              Upload exposé PDF
            </TabsTrigger>
          </TabsList>
          <TabsContent value="text">
            <Textarea
              id="importListingText"
              aria-label="Listing text"
              rows={8}
              placeholder="Paste the full listing text here…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </TabsContent>
          <TabsContent value="pdf">
            <label
              htmlFor="importListingPdf"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground hover:bg-muted/50"
            >
              <FileUp className="h-6 w-6" />
              {file ? file.name : `Choose a PDF (max ${MAX_PDF_MB} MB)`}
              <input
                id="importListingPdf"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </TabsContent>
        </Tabs>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        {needsPass && (
          <p
            className="rounded-md border bg-muted/40 p-3 text-sm"
            role="alert"
            data-testid="import-needs-pass"
          >
            AI listing import is part of the HeimPath Pass, and your account has
            no active pass.{" "}
            <Link
              to="/settings"
              search={{ tab: "plan" }}
              className="font-medium underline"
            >
              Get the HeimPath Pass
            </Link>
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="gap-2"
            data-testid="import-listing-submit"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isLoading ? "Reading listing…" : "Fill in the form"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ImportListingDialog }
