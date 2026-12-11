import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Printer,
} from "lucide-react"
import { type ReactNode, useState } from "react"
import { useTranslation } from "react-i18next"
import { formatRate } from "@/common/utils/formatters"
import { PrintFooter, PrintHeader } from "@/components/Common/PrintReport"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import type {
  ChecklistCategory,
  ChecklistItem,
  PropertyViewing,
  PropertyViewingUpdate,
} from "@/models/viewing"
import {
  categoryLabel,
  completionPercent,
  formatViewingDate,
  itemLabel,
} from "./viewingFormat"

/******************************************************************************
                              Components
******************************************************************************/

/** Controlled notes input that only fires onSave on blur, not on every keystroke. */
function ItemNotesInput(
  props: Readonly<{
    notes: string
    readOnly?: boolean
    onSave: (notes: string) => void
  }>,
) {
  const { notes: savedNotes, readOnly, onSave } = props
  const { t } = useTranslation("viewing")
  const [localValue, setLocalValue] = useState(savedNotes)

  return (
    <Input
      placeholder={readOnly ? "" : t("detail.addNote")}
      value={localValue}
      readOnly={readOnly}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={() => {
        if (localValue !== savedNotes) onSave(localValue)
      }}
      className={cn(
        "ml-7 h-8 text-sm",
        // In print: a note as plain text, no empty fields
        "print:h-auto print:border-0 print:px-0 print:py-0 print:text-muted-foreground print:shadow-none",
        !localValue && "print:hidden",
      )}
    />
  )
}

function CategoryAccordion(
  props: Readonly<{
    category: ChecklistCategory
    readOnly?: boolean
    onItemChange: (
      categoryId: string,
      itemId: string,
      changes: Partial<ChecklistItem>,
    ) => void
  }>,
) {
  const { category, readOnly, onItemChange } = props
  const { t } = useTranslation("viewing")
  const [open, setOpen] = useState(true)
  const pct = completionPercent([category])

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3">
          <span className="font-medium">{categoryLabel(t, category)}</span>
          <Badge
            variant={pct === 100 ? "default" : "secondary"}
            className="text-xs"
          >
            {formatRate(pct)}
          </Badge>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 print:hidden" />
        ) : (
          <ChevronDown className="h-4 w-4 print:hidden" />
        )}
      </button>

      {open && (
        <div className="divide-y">
          {category.items.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 space-y-2 break-inside-avoid print:py-2 print:space-y-1"
            >
              <div className="flex items-start gap-3">
                <Checkbox
                  id={`${category.id}-${item.id}`}
                  checked={item.checked}
                  disabled={readOnly}
                  onCheckedChange={(checked) =>
                    onItemChange(category.id, item.id, { checked: !!checked })
                  }
                  // Keep the checked fill and tick when printed
                  className="mt-0.5 [print-color-adjust:exact]"
                />
                <Label
                  htmlFor={`${category.id}-${item.id}`}
                  className="cursor-pointer leading-snug"
                >
                  {itemLabel(t, category.id, item)}
                </Label>
              </div>
              {(!readOnly || item.notes) && (
                <ItemNotesInput
                  notes={item.notes}
                  readOnly={readOnly}
                  onSave={(notes) =>
                    onItemChange(category.id, item.id, { notes })
                  }
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface IProps {
  viewing: PropertyViewing
  isSaving: boolean
  onBack: () => void
  onUpdate: (updates: PropertyViewingUpdate) => void
  /** Without a pass: show the checklist, but nothing can be changed (#312). */
  readOnly?: boolean
  /** Shown under the header, e.g. the pass unlock panel. */
  notice?: ReactNode
}

/** Detailed checklist view for a single property viewing. */
function ViewingDetail(props: Readonly<IProps>) {
  const { viewing, isSaving, onBack, onUpdate, readOnly, notice } = props
  const [localNotes, setLocalNotes] = useState(viewing.notes ?? "")
  const { t } = useTranslation("viewing")
  const pct = completionPercent(viewing.checklistData)
  const viewedLine =
    viewing.viewedAt &&
    t("detail.viewed", { date: formatViewingDate(viewing.viewedAt) })

  const handleItemChange = (
    categoryId: string,
    itemId: string,
    changes: Partial<ChecklistItem>,
  ) => {
    const updated = viewing.checklistData.map((cat) => {
      if (cat.id !== categoryId) return cat
      return {
        ...cat,
        items: cat.items.map((item) =>
          item.id === itemId ? { ...item, ...changes } : item,
        ),
      }
    })
    onUpdate({ checklistData: updated })
  }

  const handleNotesBlur = () => {
    if (localNotes !== (viewing.notes ?? "")) {
      onUpdate({ notes: localNotes })
    }
  }

  return (
    <div className="mx-auto max-w-[1040px] space-y-6">
      {/* Print-only header, as in the PDF reports */}
      <PrintHeader
        title={t("list.title")}
        meta={[viewing.address, viewedLine].filter(Boolean).join(" · ")}
        date={t("detail.printed", {
          date: formatViewingDate(new Date().toISOString()),
        })}
      />

      {/* Header (in print, the print header above shows it) */}
      <div className="flex items-start gap-3 print:hidden">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="mt-0.5 gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("detail.back")}
        </Button>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap print:hidden">
        <div>
          <h2 className="text-xl font-bold">{viewing.address}</h2>
          {viewedLine && (
            <p className="text-muted-foreground text-sm mt-0.5">{viewedLine}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {isSaving && (
            <span className="text-xs text-muted-foreground">
              {t("detail.saving")}
            </span>
          )}
          <Badge
            variant={pct === 100 ? "default" : "secondary"}
            className="text-sm px-3 py-1"
          >
            <CheckCircle2 className="h-4 w-4 mr-1.5" />
            {t("detail.complete", { percent: formatRate(pct) })}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-2 print:hidden"
          >
            <Printer className="h-4 w-4" />
            {t("detail.print")}
          </Button>
        </div>
      </div>

      {notice}

      {/* Overall progress bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 bg-muted rounded-full h-2 [print-color-adjust:exact]">
          <div
            className="bg-primary h-2 rounded-full transition-all [print-color-adjust:exact]"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm text-muted-foreground w-10 text-right">
          {formatRate(pct)}
        </span>
      </div>

      {/* Accordion categories */}
      <div className="space-y-3">
        {viewing.checklistData.map((cat) => (
          <CategoryAccordion
            key={cat.id}
            category={cat}
            readOnly={readOnly}
            onItemChange={handleItemChange}
          />
        ))}
      </div>

      {/* General notes */}
      <div className="space-y-2">
        <Label>{t("detail.generalNotes")}</Label>
        <Textarea
          placeholder={t("detail.generalNotesPlaceholder")}
          value={localNotes}
          onChange={(e) => setLocalNotes(e.target.value)}
          onBlur={handleNotesBlur}
          readOnly={readOnly}
          rows={4}
          className="print:resize-none"
        />
      </div>

      <PrintFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ViewingDetail }
