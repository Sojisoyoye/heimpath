/**
 * Plan Menu
 * A quiet "…" menu for rare actions on a plan, such as deleting it.
 */

import { MoreHorizontal } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface IProps {
  onDelete: () => void
  /** Accessible name of the trigger, e.g. "Options for My apartment". */
  label?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "…" menu with "Delete plan". */
function PlanMenu(props: Readonly<IProps>) {
  const { t } = useTranslation("plan")
  const { onDelete, label = t("menu.label") } = props

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          className="size-11 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          variant="destructive"
          onSelect={onDelete}
          data-testid="delete-plan"
        >
          {t("menu.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanMenu }
