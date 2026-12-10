/**
 * Previous / "Page x of y" / Next controls under the Learn lists.
 * Renders nothing when there is a single page.
 */

import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

interface IProps {
  page: number
  totalPages: number
  /** Disable both buttons, e.g. while the next page loads. */
  disabled?: boolean
  onPageChange: (page: number) => void
}

function ListPagination(props: Readonly<IProps>) {
  const { page, totalPages, disabled = false, onPageChange } = props
  const { t } = useTranslation("learn")
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page - 1)}
        disabled={page === 1 || disabled}
      >
        {t("common.previous")}
      </Button>
      <span className="text-sm text-muted-foreground">
        {t("common.pageOf", { page, total: totalPages })}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page + 1)}
        disabled={page === totalPages || disabled}
      >
        {t("common.next")}
      </Button>
    </div>
  )
}

export { ListPagination }
