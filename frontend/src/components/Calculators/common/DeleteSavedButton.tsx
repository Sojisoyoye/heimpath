/**
 * Delete Saved Button
 * The bin icon next to a saved calculation or assessment.
 */

import { Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  /** Name of the saved item, read out as "Delete <name>". */
  itemLabel: string
  onDelete: () => void
  disabled?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Icon-only delete button with an accessible name. */
function DeleteSavedButton(props: Readonly<IProps>) {
  const { itemLabel, onDelete, disabled } = props
  const { t } = useTranslation("calculators")

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onDelete}
      disabled={disabled}
      className="ml-2 text-destructive hover:text-destructive"
      aria-label={t("common.deleteItem", { label: itemLabel })}
      title={t("common.delete")}
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </Button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DeleteSavedButton }
