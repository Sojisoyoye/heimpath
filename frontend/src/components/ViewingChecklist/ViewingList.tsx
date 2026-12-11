import { Trash2 } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { formatRate } from "@/common/utils/formatters"
import { Button } from "@/components/ui/button"
import type { PropertyViewing } from "@/models/viewing"
import { completionPercent, formatViewingDate } from "./viewingFormat"

/******************************************************************************
                              Components
******************************************************************************/

interface IProps {
  viewings: PropertyViewing[]
  isDeleting: boolean
  onSelect: (id: string) => void
  /** Omit for the read-only list (no pass): viewings can still be deleted. */
  onCreate?: () => void
  onDelete: (id: string) => void
  /** Shown under the header, e.g. the pass unlock panel. */
  notice?: ReactNode
}

/** One viewing as a hairline row: address, date, progress and delete. */
function ViewingRow(
  props: Readonly<{
    viewing: PropertyViewing
    isDeleting: boolean
    onSelect: (id: string) => void
    onDelete: (id: string) => void
  }>,
) {
  const { viewing, isDeleting, onSelect, onDelete } = props
  const { t } = useTranslation("viewing")
  const pct = completionPercent(viewing.checklistData)
  const date = viewing.viewedAt && formatViewingDate(viewing.viewedAt)

  return (
    <li className="flex items-center gap-3 border-b" data-testid="viewing-item">
      <button
        type="button"
        onClick={() => onSelect(viewing.id)}
        className="flex min-w-0 flex-1 flex-col gap-1 py-4 text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:gap-6"
      >
        <span className="min-w-0 flex-1 truncate font-medium">
          {viewing.address}
        </span>
        <span className="flex shrink-0 items-center gap-4 text-sm text-muted-foreground tabular-nums">
          {date && <span>{date}</span>}
          <span>{t("list.checked", { percent: formatRate(pct) })}</span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 text-muted-foreground hover:text-destructive"
        disabled={isDeleting}
        aria-label={t("list.delete")}
        onClick={() => onDelete(viewing.id)}
      >
        <Trash2 aria-hidden="true" className="h-4 w-4" />
      </Button>
    </li>
  )
}

/** List of all property viewings with create button. */
function ViewingList(props: Readonly<IProps>) {
  const { viewings, isDeleting, onSelect, onCreate, onDelete, notice } = props
  const { t } = useTranslation("viewing")

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="mb-5 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
        <div>
          <h1 className={PAGE_TITLE_CLASS}>{t("list.title")}</h1>
          <p className="mt-1.5 text-muted-foreground">{t("list.subtitle")}</p>
        </div>
        {onCreate && (
          <Button
            onClick={onCreate}
            size="lg"
            className="h-12 w-full px-4 text-[15px] md:h-10 md:w-auto md:text-sm"
            data-primary-cta
          >
            {t("list.add")}
          </Button>
        )}
      </div>

      {notice && <div className="mb-8">{notice}</div>}

      {viewings.length === 0 ? (
        <p className="border-t pt-5 text-muted-foreground">{t("list.empty")}</p>
      ) : (
        <ul aria-label={t("list.ariaLabel")} className="border-t">
          {viewings.map((v) => (
            <ViewingRow
              key={v.id}
              viewing={v}
              isDeleting={isDeleting}
              onSelect={onSelect}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ViewingList }
