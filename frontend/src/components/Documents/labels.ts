/**
 * Translated labels shared by the document views: document types, risk
 * levels and the automatic-deletion note. Values from the API that are not
 * in a known set are shown as they are.
 */

import type { TFunction } from "i18next"

import { formatDate } from "@/common/utils/formatters"
import type { DocumentType } from "@/models/document"

/******************************************************************************
                              Types
******************************************************************************/

type DocumentsT = TFunction<"documents">

export type RiskLevel = "high" | "medium" | "low"

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENT_TYPES: ReadonlySet<string> = new Set<DocumentType>([
  "kaufvertrag",
  "mietvertrag",
  "expose",
  "nebenkostenabrechnung",
  "grundbuchauszug",
  "teilungserklaerung",
  "hausgeldabrechnung",
  "wohnungsgrundriss",
  "weg_protokolle",
])

const RISK_LEVELS: ReadonlySet<string> = new Set<RiskLevel>([
  "high",
  "medium",
  "low",
])

const EXPIRY_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "Purchase Agreement" / "Kaufvertrag"; "Unknown" for an unrecognised type. */
export function documentTypeLabel(t: DocumentsT, type: string): string {
  if (DOCUMENT_TYPES.has(type)) return t(`types.${type as DocumentType}`)
  return type === "unknown" ? t("unknownType") : type
}

export function isRiskLevel(value: string): value is RiskLevel {
  return RISK_LEVELS.has(value)
}

/** "high" / "hoch" for a risk level or priority. */
export function levelLabel(t: DocumentsT, level: string): string {
  return isRiskLevel(level) ? t(`level.${level}`) : level
}

/** "high risk" / "hohes Risiko". */
export function riskBadgeLabel(t: DocumentsT, level: string): string {
  return isRiskLevel(level) ? t(`riskBadge.${level}`) : level
}

/** "Deleted automatically within 24 hours after Jan 8, 2027". */
export function autoDeleteLabel(t: DocumentsT, expiresAt: string): string {
  return t("autoDelete", { date: formatDate(expiresAt, EXPIRY_DATE_FORMAT) })
}
