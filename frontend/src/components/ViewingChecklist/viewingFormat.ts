/**
 * Shared display helpers for the viewing checklist: progress, dates and the
 * translated checklist labels.
 *
 * The checklist is stored per viewing with English labels (the template in
 * checklistTemplate.ts). The labels are translated at render time by their
 * ids, and only when the stored label is still the template's English text;
 * anything else (an older template, a hand-edited row) is shown as stored.
 */

import type { TFunction } from "i18next"

import { getDateLocale, getLocale } from "@/i18n/locales"
import en from "@/i18n/locales/en/viewing.json"
import type { ChecklistCategory, ChecklistItem } from "@/models/viewing"

/******************************************************************************
                              Types
******************************************************************************/

type ViewingT = TFunction<"viewing">
type CategoryId = keyof typeof en.checklist

/******************************************************************************
                              Functions
******************************************************************************/

/** Share of ticked items, 0–100, rounded. */
function completionPercent(categories: ChecklistCategory[]): number {
  const all = categories.flatMap((c) => c.items)
  if (all.length === 0) return 0
  return Math.round((all.filter((i) => i.checked).length / all.length) * 100)
}

/** English keeps its day-month dates ("9 Dec 2026"); German "9. Dez. 2026". */
function formatViewingDate(iso: string): string {
  const locale = getLocale() === "en" ? "en-GB" : getDateLocale()
  return new Date(iso).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function templateCategory(id: string) {
  return Object.hasOwn(en.checklist, id)
    ? en.checklist[id as CategoryId]
    : undefined
}

/** The category's label in the active language. */
function categoryLabel(t: ViewingT, category: ChecklistCategory): string {
  const english = templateCategory(category.id)?.label
  if (english !== category.label) return category.label
  return t(`checklist.${category.id as CategoryId}.label`)
}

/** The item's label in the active language. */
function itemLabel(
  t: ViewingT,
  categoryId: string,
  item: ChecklistItem,
): string {
  const items: Record<string, string> | undefined =
    templateCategory(categoryId)?.items
  if (!items || !Object.hasOwn(items, item.id)) return item.label
  if (items[item.id] !== item.label) return item.label
  return t(`checklist.${categoryId}.items.${item.id}` as never)
}

/******************************************************************************
                              Export
******************************************************************************/

export { categoryLabel, completionPercent, formatViewingDate, itemLabel }
