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

/*
 * Three-colour rule, as in the app (src/index.css): ink and greys, one teal
 * accent for the headline result, and royal red only for negative money.
 */
export const BRAND_INK = [17, 17, 19] as const // #111113 — --foreground, wordmark
export const BRAND_TEAL = [0, 125, 112] as const // #007d70 — --primary, logo bar
export const BRAND_RED = [98, 0, 0] as const // #620000 — --destructive, losses only
export const TEXT_DARK = BRAND_INK
export const TEXT_MUTED = [91, 91, 99] as const // #5b5b63 — --muted-foreground
export const RULE_GREY = [212, 212, 216] as const // #d4d4d8 — --input
export const ROW_GREY = [246, 246, 247] as const // #f6f6f7 — --muted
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

  // Teal bar, matching the in-app logo
  doc.setFillColor(...BRAND_TEAL)
  doc.roundedRect(PAGE_MARGIN, y, 2.4, 12, 0.6, 0.6, "F")

  // Wordmark in ink, matching the in-app logo
  doc.setTextColor(...BRAND_INK)
  doc.setFontSize(18)
  doc.setFont("helvetica", "bold")
  doc.text("HeimPath", PAGE_MARGIN + 6, y + 5)

  // Subtitle
  doc.setFontSize(11)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_MUTED)
  doc.text(subtitle, PAGE_MARGIN + 6, y + 11)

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

  // Grey divider
  doc.setDrawColor(...RULE_GREY)
  doc.setLineWidth(0.4)
  doc.line(PAGE_MARGIN, y, PAGE_MARGIN + CONTENT_WIDTH, y)
  y += 6

  return y
}

/** Add a section title. */
export function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(...BRAND_INK)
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
      fillColor: [...ROW_GREY] as [number, number, number],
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
    doc.setTextColor(...BRAND_INK)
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
