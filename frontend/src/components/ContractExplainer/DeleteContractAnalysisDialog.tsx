/**
 * Delete Contract Analysis Confirmation Dialog
 * Confirms permanent deletion of a contract analysis
 */

import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface IProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  isPending?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Confirmation dialog for contract analysis deletion. */
function DeleteContractAnalysisDialog(props: Readonly<IProps>) {
  const { open, onOpenChange, onConfirm, isPending = false } = props
  const { t } = useTranslation("contract")

  // Keep the dialog open while the delete is in flight (no Escape/overlay close).
  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending && !nextOpen) return
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("delete.title")}</DialogTitle>
          <DialogDescription>{t("delete.description")}</DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-4">
          <DialogClose asChild>
            <Button variant="outline" disabled={isPending}>
              {t("delete.cancel")}
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? t("delete.deleting") : t("delete.button")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DeleteContractAnalysisDialog }
