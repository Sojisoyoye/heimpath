/**
 * Delete Account Modal Component
 * Account deletion with multi-step confirmation
 */

import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface IProps {
  email: string
  onDelete?: () => Promise<void>
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const DELETION_CONSEQUENCES = [
  "journeys",
  "bookmarks",
  "calculations",
  "unrecoverable",
  "subscription",
  "refund",
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Delete account modal with confirmation. */
function DeleteAccountModal(props: Readonly<IProps>) {
  const { email, onDelete, className } = props
  const { t } = useTranslation("settings")

  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState<"warning" | "confirm">("warning")
  const [confirmText, setConfirmText] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)

  const confirmationPhrase = t("accountDeletion.phrase")
  const isConfirmValid = confirmText.toLowerCase() === confirmationPhrase

  const handleProceed = () => {
    setStep("confirm")
  }

  const handleDelete = async () => {
    if (!isConfirmValid) return

    setIsDeleting(true)
    try {
      if (onDelete) {
        await onDelete()
      } else {
        // Simulate deletion for demo
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      setIsOpen(false)
    } catch (error) {
      console.error("Deletion failed:", error)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleClose = () => {
    setIsOpen(false)
    // Reset state after dialog closes
    setTimeout(() => {
      setStep("warning")
      setConfirmText("")
    }, 300)
  }

  return (
    <Card className={cn("border-destructive/50", className)}>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2 text-destructive">
          <Trash2 className="h-5 w-5" />
          {t("accountDeletion.title")}
        </CardTitle>
        <CardDescription>{t("accountDeletion.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button variant="destructive">
              {t("accountDeletion.trigger")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            {step === "warning" ? (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    {t("accountDeletion.warningTitle")}
                  </DialogTitle>
                  <DialogDescription>
                    {t("accountDeletion.warningDescription")}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                    <p className="text-sm font-medium text-destructive mb-3">
                      {t("accountDeletion.willBeDeleted")}
                    </p>
                    <ul className="space-y-2">
                      {DELETION_CONSEQUENCES.map((consequence) => (
                        <li
                          key={consequence}
                          className="flex items-start gap-2 text-sm"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-destructive shrink-0" />
                          <span className="text-muted-foreground">
                            {t(`accountDeletion.consequences.${consequence}`)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg bg-muted p-4">
                    <p className="text-sm">
                      <strong>{t("accountDeletion.accountLabel")}</strong>
                    </p>
                    <p className="text-sm text-muted-foreground font-mono mt-1">
                      {email}
                    </p>
                  </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button variant="outline" onClick={handleClose}>
                    {t("accountDeletion.cancel")}
                  </Button>
                  <Button variant="destructive" onClick={handleProceed}>
                    {t("accountDeletion.continue")}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    {t("accountDeletion.finalTitle")}
                  </DialogTitle>
                  <DialogDescription>
                    {t("accountDeletion.finalDescription")}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="confirm">
                      <Trans
                        t={t}
                        i18nKey="accountDeletion.typePhrase"
                        values={{ phrase: confirmationPhrase }}
                        components={{ strong: <strong /> }}
                      />
                    </Label>
                    <Input
                      id="confirm"
                      type="text"
                      placeholder={confirmationPhrase}
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      className={cn(
                        isConfirmValid &&
                          "border-destructive focus-visible:ring-destructive",
                      )}
                    />
                  </div>

                  <div className="flex items-start gap-2 rounded-lg bg-muted p-3">
                    <AlertTriangle className="h-4 w-4 text-foreground shrink-0 mt-0.5" />
                    <p className="text-xs text-foreground">
                      {t("accountDeletion.lastChance")}
                    </p>
                  </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button variant="outline" onClick={() => setStep("warning")}>
                    {t("accountDeletion.goBack")}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={!isConfirmValid || isDeleting}
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t("accountDeletion.deleting")}
                      </>
                    ) : (
                      <>
                        <Trash2 className="mr-2 h-4 w-4" />
                        {t("accountDeletion.confirm")}
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </>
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

export { DeleteAccountModal }
