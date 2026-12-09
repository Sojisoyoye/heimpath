/**
 * Delete Contract Analysis Confirmation Dialog
 * Confirms permanent deletion of a contract analysis
 */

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

  // Keep the dialog open while the delete is in flight (no Escape/overlay close).
  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending && !nextOpen) return
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete analysis</DialogTitle>
          <DialogDescription>
            This permanently deletes the analysis and disables any share link
            you created for it. You will not be able to undo this action.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-4">
          <DialogClose asChild>
            <Button variant="outline" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete"}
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
