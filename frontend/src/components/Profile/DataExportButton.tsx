/**
 * Data Export Button Component
 * GDPR-compliant data export functionality
 */

import { Check, Download, FileJson, Info, Loader2 } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface IProps {
  onExport?: () => Promise<Blob>
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const EXPORTED_DATA_TYPES = [
  "profile",
  "journeys",
  "bookmarks",
  "calculations",
  "activity",
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Data export button with info dialog. */
function DataExportButton(props: Readonly<IProps>) {
  const { onExport, className } = props
  const { t } = useTranslation("settings")

  const [isOpen, setIsOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isComplete, setIsComplete] = useState(false)

  const handleExport = async () => {
    setIsExporting(true)
    setIsComplete(false)

    try {
      if (onExport) {
        const blob = await onExport()
        // Download the blob
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `heimpath-data-export-${new Date().toISOString().split("T")[0]}.json`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      } else {
        // Simulate export for demo
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      setIsComplete(true)
    } catch (error) {
      console.error("Export failed:", error)
    } finally {
      setIsExporting(false)
    }
  }

  const handleClose = () => {
    setIsOpen(false)
    // Reset state after dialog closes
    setTimeout(() => {
      setIsComplete(false)
    }, 300)
  }

  return (
    <Card className={cn(className)}>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Download aria-hidden="true" className="h-5 w-5 text-primary" />
          {t("dataExport.title")}
        </CardTitle>
        <CardDescription>{t("dataExport.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <FileJson className="mr-2 h-4 w-4" />
              {t("dataExport.request")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("dataExport.title")}</DialogTitle>
              <DialogDescription>
                {t("dataExport.dialogDescription")}
              </DialogDescription>
            </DialogHeader>

            {isComplete ? (
              <div className="flex flex-col items-center py-6 text-center">
                <Check aria-hidden="true" className="h-8 w-8 text-primary" />
                <h4 className="mt-4 font-semibold">
                  {t("dataExport.complete")}
                </h4>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("dataExport.completeBody")}
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <div className="rounded-lg border p-4">
                    <p className="text-sm font-medium mb-3">
                      {t("dataExport.included")}
                    </p>
                    <ul className="space-y-2">
                      {EXPORTED_DATA_TYPES.map((type) => (
                        <li key={type} className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <div>
                            <span className="text-sm font-medium">
                              {t(`dataExport.types.${type}.label`)}
                            </span>
                            <p className="text-xs text-muted-foreground">
                              {t(`dataExport.types.${type}.description`)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg bg-muted p-3">
                    <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <p className="text-xs text-foreground">
                      {t("dataExport.note")}
                    </p>
                  </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button variant="outline" onClick={handleClose}>
                    {t("dataExport.cancel")}
                  </Button>
                  <Button onClick={handleExport} disabled={isExporting}>
                    {isExporting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t("dataExport.exporting")}
                      </>
                    ) : (
                      <>
                        <Download className="mr-2 h-4 w-4" />
                        {t("dataExport.download")}
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </>
            )}

            {isComplete && (
              <DialogFooter>
                <Button onClick={handleClose}>{t("dataExport.done")}</Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DataExportButton }
