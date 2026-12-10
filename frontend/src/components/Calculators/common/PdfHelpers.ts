/**
 * Shared PDF generation helpers for calculator reports.
 * Used by GenerateEvaluationPdf and GenerateHiddenCostsPdf.
 */

import type jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import { PDF_DISCLAIMER_TEXT } from "@/common/constants/legalDisclaimer"

/******************************************************************************
                              Constants
******************************************************************************/

/** Accent for PDF section rules and totals; to be replaced by the calm palette (phase 3). */
export const BRAND_BLUE = [21, 93, 252] as const // #155DFC
const BRAND_INK = [17, 17, 19] as const // #111113 — the in-app logo tile and wordmark
const BRAND_TEAL = [0, 125, 112] as const // #007d70 — the in-app logo bar (--primary)
export const TEXT_DARK = [17, 24, 39] as const // #111827
export const TEXT_MUTED = [107, 114, 128] as const // #6b7280
export const PAGE_MARGIN = 20
export const CONTENT_WIDTH = 170 // A4 width (210) minus 2 * margin
/** Space kept free at the page bottom for the disclaimer + branding footer. */
export const FOOTER_RESERVED_HEIGHT = 25

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Make app-formatted text safe for jsPDF's built-in fonts, which only cover
 * WinAnsi: the U+2212 minus sign used by `formatMoney` becomes a hyphen.
 */
export function toPdfText(text: string): string {
  return text.replace(/\u2212/g, "-")
}

/** Add branded header to the PDF. */
export function addHeader(
  doc: jsPDF,
  subtitle: string,
  date: string,
  address?: string,
): number {
  let y = PAGE_MARGIN

  // Ink tile with a house glyph and a teal base bar, matching the in-app Logo
  doc.setFillColor(...BRAND_INK)
  doc.roundedRect(PAGE_MARGIN, y, 12, 12, 2, 2, "F")
  doc.setFillColor(...BRAND_TEAL)
  doc.rect(PAGE_MARGIN + 2, y + 10.4, 8, 0.8, "F")
  doc.setFillColor(255, 255, 255)
  const cx = PAGE_MARGIN + 6
  doc.triangle(cx, y + 3, cx - 3, y + 7, cx + 3, y + 7, "F")
  doc.rect(cx - 2.2, y + 7, 4.4, 3, "F")

  // Wordmark in ink, matching the in-app logo
  doc.setTextColor(...BRAND_INK)
  doc.setFontSize(18)
  doc.setFont("helvetica", "bold")
  doc.text("HeimPath", PAGE_MARGIN + 16, y + 5)

  // Subtitle
  doc.setFontSize(11)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_MUTED)
  doc.text(subtitle, PAGE_MARGIN + 16, y + 11)

  y += 18

  // Address and date
  doc.setFontSize(9)
  doc.setTextColor(...TEXT_MUTED)
  if (address) {
    doc.text(address, PAGE_MARGIN, y)
    y += 5
  }
  doc.text(`Generated: ${date}`, PAGE_MARGIN, y)
  y += 4

  // Blue divider
  doc.setDrawColor(...BRAND_BLUE)
  doc.setLineWidth(0.8)
  doc.line(PAGE_MARGIN, y, PAGE_MARGIN + CONTENT_WIDTH, y)
  y += 6

  return y
}

/** Add a section title. */
export function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(...BRAND_BLUE)
  doc.text(title, PAGE_MARGIN, y)
  return y + 2
}

/** Add a two-column table using autoTable. */
export function addTable(
  doc: jsPDF,
  rows: [string, string][],
  startY: number,
): number {
  autoTable(doc, {
    startY,
    margin: {
      left: PAGE_MARGIN,
      right: PAGE_MARGIN,
      bottom: FOOTER_RESERVED_HEIGHT,
    },
    tableWidth: CONTENT_WIDTH,
    head: [],
    body: rows,
    theme: "plain",
    styles: {
      fontSize: 9,
      cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
      textColor: [...TEXT_DARK] as [number, number, number],
    },
    columnStyles: {
      0: { cellWidth: CONTENT_WIDTH * 0.55, fontStyle: "normal" },
      1: {
        cellWidth: CONTENT_WIDTH * 0.45,
        halign: "right",
        fontStyle: "bold",
      },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
  })

  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY
}

/** Add footer to every page. */
export function addFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    const pageHeight = doc.internal.pageSize.getHeight()

    // Disclaimer (RDG/StBerG) — wrapped to fit the content width
    doc.setFontSize(7)
    doc.setTextColor(...TEXT_MUTED)
    const disclaimerLines = doc.splitTextToSize(
      PDF_DISCLAIMER_TEXT,
      CONTENT_WIDTH,
    ) as string[]
    doc.text(disclaimerLines, PAGE_MARGIN, pageHeight - 17)

    // Branding + page number
    doc.setFontSize(8)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(...BRAND_BLUE)
    doc.text("HeimPath", PAGE_MARGIN, pageHeight - 8)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(...TEXT_MUTED)
    doc.text(
      `Page ${i} of ${pageCount}`,
      PAGE_MARGIN + CONTENT_WIDTH,
      pageHeight - 8,
      { align: "right" },
    )
  }
}

/** Check if we need a new page and add one if so. */
export function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  const pageHeight = doc.internal.pageSize.getHeight()
  if (y + needed > pageHeight - FOOTER_RESERVED_HEIGHT) {
    doc.addPage()
    return PAGE_MARGIN
  }
  return y
}
