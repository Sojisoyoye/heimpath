/**
 * Import Listing Dialog
 * The user pastes the listing text (or uploads the exposé PDF) and we fill the
 * form from it. HeimPath never fetches portal pages itself; the content is
 * processed once and not stored.
 */

import { Link } from "@tanstack/react-router"
import { FileUp, Loader2 } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"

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
import type { EvaluateT } from "../result/translate"

interface IProps {
  onImported: (extraction: ListingExtraction, listingUrl: string) => void
}

const MAX_PDF_MB = 10

/** Turn an API error into a short message for the dialog. */
function errorMessage(err: unknown, t: EvaluateT): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | undefined)?.detail
    if (typeof detail === "string") return detail
    if (err.status === 429) return t("import.tooMany")
  }
  return t("import.failed")
}

/** Default component. Paste-or-upload listing import. */
function ImportListingDialog(props: IProps) {
  const { onImported } = props
  const { t } = useTranslation("evaluate")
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
      setError(t("import.pdfTooLarge", { mb: MAX_PDF_MB }))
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
      setError(errorMessage(err, t))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          data-testid="import-listing-button"
        >
          {t("import.button")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("import.title")}</DialogTitle>
          <DialogDescription>{t("import.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="importListingUrl">{t("import.urlLabel")}</Label>
          <Input
            id="importListingUrl"
            placeholder="https://www.immobilienscout24.de/expose/123456789"
            value={listingUrl}
            onChange={(e) => setListingUrl(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t("import.urlHint")}</p>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "text" | "pdf")}>
          <TabsList className="w-full">
            <TabsTrigger value="text" className="flex-1">
              {t("import.tabText")}
            </TabsTrigger>
            <TabsTrigger value="pdf" className="flex-1">
              {t("import.tabPdf")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="text">
            <Textarea
              id="importListingText"
              aria-label={t("import.textLabel")}
              rows={8}
              placeholder={t("import.textPlaceholder")}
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
              {file ? file.name : t("import.choosePdf", { mb: MAX_PDF_MB })}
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
            <Trans
              t={t}
              i18nKey="import.needsPass"
              components={{
                linkTo: (
                  <Link
                    to="/settings"
                    search={{ tab: "plan" }}
                    className="font-medium underline"
                  />
                ),
              }}
            />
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
            {isLoading ? t("import.reading") : t("import.submit")}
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
