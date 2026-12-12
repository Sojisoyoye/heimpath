/**
 * Shared PDF generation helpers for calculator reports.
 * Used by GenerateEvaluationPdf and GenerateHiddenCostsPdf.
 *
 * Layout (mm, A4): 20 mm side margins, one vertical rhythm. A header with
 * the logo (teal bar + wordmark), the report title, a muted meta line and a
 * rule; sections of a title and a two-column table; a footer on every page
 * with a rule, the RDG/StBerG disclaimer, the logo and the page number.
 * All fixed text follows the active language (namespace `calculators`).
 */

import i18next from "i18next"
import jsPDF from "jspdf"
import autoTable, { type CellHookData, type UserOptions } from "jspdf-autotable"
import { getPdfDisclaimerText } from "@/common/constants/legalDisclaimer"

/******************************************************************************
                              Types
******************************************************************************/

type Rgb = readonly [number, number, number]

export interface Highlight {
  label: string
  value: string
  /** Colour of the value: ink, or royal red for negative money. */
  valueColor?: Rgb
  /** Up to two muted lines on the right, level with the label and value. */
  aside?: readonly string[]
}

/******************************************************************************
                              Constants
******************************************************************************/

/*
 * Three-colour rule, as in the app (src/index.css): ink and greys, one teal
 * accent for the headline result and the logo, and royal red only for
 * negative money.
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
export const FOOTER_RESERVED_HEIGHT = 30
/** Space between two sections, and below the header and highlight box. */
const SECTION_GAP = 9

const FONT_FAMILY = "InstrumentSans"
const FALLBACK_FAMILY = "helvetica"
/** Static Instrument Sans (scripts/build-pdf-fonts.py), served from public/. */
const FONT_FILES = {
  normal: "InstrumentSans-Regular.ttf",
  bold: "InstrumentSans-SemiBold.ttf",
} as const
const FONT_URL = `${import.meta.env.BASE_URL}fonts/instrument-sans/`

const BODY_SIZE = 9
const SECTION_TITLE_SIZE = 10.5
/** Section title baseline to the top of its table. */
const TITLE_TO_TABLE = 3.5
const PT_TO_MM = 25.4 / 72
const CELL_PADDING = { top: 2, bottom: 2, left: 3, right: 3 }
/** Height of a body table row: a line of text (autoTable: 1.15) + padding. */
const ROW_HEIGHT =
  BODY_SIZE * PT_TO_MM * 1.15 + CELL_PADDING.top + CELL_PADDING.bottom

/** Font family of each document: Instrument Sans, or Helvetica as fallback. */
const families = new WeakMap<jsPDF, string>()
let fontFiles: Promise<Record<keyof typeof FONT_FILES, string>> | undefined

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Make app-formatted text safe for every PDF font: the U+2212 minus sign
 * used by `formatMoney` becomes a hyphen (the Helvetica fallback only covers
 * WinAnsi, and a hyphen matches the app's look in both).
 */
export function toPdfText(text: string): string {
  return text.replace(/−/g, "-")
}

/** Today's date for the report header: "11.12.2026" in every language. */
export function reportDate(): string {
  return new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

/** "1. Property Overview": a section title with its number. */
export function numbered(index: number, title: string): string {
  return `${index}. ${title}`
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCodePoint(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

async function fetchFont(file: string): Promise<string> {
  const response = await fetch(`${FONT_URL}${file}`)
  if (!response.ok) throw new Error(`Font ${file}: ${response.status}`)
  return toBase64(await response.arrayBuffer())
}

/** Fetch the report fonts once per page load (not part of the JS bundle). */
function loadFontFiles() {
  fontFiles ??= Promise.all([
    fetchFont(FONT_FILES.normal),
    fetchFont(FONT_FILES.bold),
  ]).then(([normal, bold]) => ({ normal, bold }))
  fontFiles.catch(() => {
    fontFiles = undefined
  })
  return fontFiles
}

/**
 * Create an A4 report document in Instrument Sans, the app's font. If the
 * fonts can't be fetched the report still renders, in Helvetica.
 */
export async function createPdfDocument(): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  try {
    const files = await loadFontFiles()
    for (const style of ["normal", "bold"] as const) {
      doc.addFileToVFS(FONT_FILES[style], files[style])
      doc.addFont(FONT_FILES[style], FONT_FAMILY, style)
    }
    families.set(doc, FONT_FAMILY)
  } catch {
    families.set(doc, FALLBACK_FAMILY)
  }
  return doc
}

/** The document's font family, for autoTable styles. */
function pdfFont(doc: jsPDF): string {
  return families.get(doc) ?? FALLBACK_FAMILY
}

/** Set font, weight, size and colour in one go. */
function setText(
  doc: jsPDF,
  size: number,
  weight: "normal" | "bold",
  color: Rgb,
): void {
  doc.setFont(pdfFont(doc), weight)
  doc.setFontSize(size)
  doc.setTextColor(...color)
}

/**
 * Draw the logo as in the app (Logo.tsx): a rounded teal bar 1.5 × 6 units,
 * a gap, then "HeimPath" in ink, semibold with tight tracking. `size` is the
 * wordmark size in pt; `baseline` its baseline.
 */
function addLogo(doc: jsPDF, x: number, baseline: number, size: number) {
  const unit = (size * PT_TO_MM) / 5 // the app's 1.5/6 units for text-xl
  const barHeight = unit * 6
  const barWidth = unit * 1.5
  const capHeight = size * PT_TO_MM * 0.7
  const barTop = baseline - capHeight / 2 - barHeight / 2
  doc.setFillColor(...BRAND_TEAL)
  doc.roundedRect(x, barTop, barWidth, barHeight, unit / 2, unit / 2, "F")

  setText(doc, size, "bold", BRAND_INK)
  doc.setCharSpace(-0.01 * size * PT_TO_MM)
  doc.text("HeimPath", x + barWidth + unit * 2, baseline)
  doc.setCharSpace(0)
}

function addRule(doc: jsPDF, y: number): void {
  doc.setDrawColor(...RULE_GREY)
  doc.setLineWidth(0.3)
  doc.line(PAGE_MARGIN, y, PAGE_MARGIN + CONTENT_WIDTH, y)
}

/** Add the branded header: logo and date, report title, address, rule. */
export function addHeader(
  doc: jsPDF,
  title: string,
  date: string,
  address?: string,
): number {
  const logoBaseline = PAGE_MARGIN + 3
  addLogo(doc, PAGE_MARGIN, logoBaseline, 15)

  setText(doc, 8.5, "normal", TEXT_MUTED)
  doc.text(
    i18next.t("calculators:pdf.generated", { date }),
    PAGE_MARGIN + CONTENT_WIDTH,
    logoBaseline,
    { align: "right" },
  )

  let y = logoBaseline + 14
  setText(doc, 17, "bold", BRAND_INK)
  doc.text(title, PAGE_MARGIN, y)

  if (address) {
    y += 6.5
    setText(doc, 9.5, "normal", TEXT_MUTED)
    doc.text(address, PAGE_MARGIN, y)
  }

  y += 5.5
  addRule(doc, y)
  return y + SECTION_GAP
}

/**
 * Add the headline result: a rounded box with a teal border, a muted label
 * over the value, and optional muted figures on the right.
 */
export function addHighlight(
  doc: jsPDF,
  highlight: Highlight,
  y: number,
): number {
  const boxHeight = 21
  const inset = 5
  const labelY = y + 7.5
  const valueY = y + 15.5

  doc.setDrawColor(...BRAND_TEAL)
  doc.setLineWidth(0.5)
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, boxHeight, 1.5, 1.5, "S")

  setText(doc, BODY_SIZE, "normal", TEXT_MUTED)
  doc.text(highlight.label, PAGE_MARGIN + inset, labelY)

  setText(doc, 17, "bold", highlight.valueColor ?? BRAND_INK)
  doc.text(highlight.value, PAGE_MARGIN + inset, valueY)

  setText(doc, BODY_SIZE, "normal", TEXT_MUTED)
  const right = PAGE_MARGIN + CONTENT_WIDTH - inset
  highlight.aside?.forEach((line, i) => {
    doc.text(line, right, i === 0 ? labelY : valueY, { align: "right" })
  })

  return y + boxHeight + SECTION_GAP
}

/** Add a section title; returns the top of the content below it. */
export function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  setText(doc, SECTION_TITLE_SIZE, "bold", BRAND_INK)
  doc.text(title, PAGE_MARGIN, y)
  return y + TITLE_TO_TABLE
}

/** Negative money after toPdfText: "-€89" (English) or "-89 €" (German). */
const NEGATIVE_MONEY = /^-.*€/

/** Royal red for negative money in value columns, as in the app. */
function colorNegativeMoney(data: CellHookData): void {
  if (data.section !== "body" || data.column.index === 0) return
  const text = data.cell.text.join("")
  if (NEGATIVE_MONEY.test(text)) data.cell.styles.textColor = [...BRAND_RED]
}

/** The table options every report table shares. */
export function tableOptions(doc: jsPDF, startY: number): UserOptions {
  return {
    startY,
    margin: {
      left: PAGE_MARGIN,
      right: PAGE_MARGIN,
      top: PAGE_MARGIN,
      bottom: FOOTER_RESERVED_HEIGHT,
    },
    tableWidth: CONTENT_WIDTH,
    theme: "plain",
    styles: {
      font: pdfFont(doc),
      fontSize: BODY_SIZE,
      cellPadding: CELL_PADDING,
      textColor: [...TEXT_DARK],
      lineColor: [...RULE_GREY],
    },
    alternateRowStyles: { fillColor: [...ROW_GREY] },
    didParseCell: colorNegativeMoney,
  }
}

/** Add a two-column table (label, value); returns its bottom. */
function addTable(
  doc: jsPDF,
  rows: [string, string][],
  startY: number,
): number {
  autoTable(doc, {
    ...tableOptions(doc, startY),
    head: [],
    body: rows,
    columnStyles: {
      0: { cellWidth: CONTENT_WIDTH * 0.62 },
      1: {
        cellWidth: CONTENT_WIDTH * 0.38,
        halign: "right",
        fontStyle: "bold",
      },
    },
  })
  return lastTableBottom(doc)
}

function lastTableBottom(doc: jsPDF): number {
  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY
}

/**
 * Add a numbered section: its title and table. A table that fits on a page
 * is kept on one page with its title; a longer one starts with at least
 * three rows under its title. Returns the top of the next section.
 */
export function addSection(
  doc: jsPDF,
  title: string,
  rows: [string, string][],
  startY: number,
): number {
  const titleHeight = TITLE_TO_TABLE + SECTION_TITLE_SIZE * PT_TO_MM
  const pageRoom =
    doc.internal.pageSize.getHeight() - FOOTER_RESERVED_HEIGHT - PAGE_MARGIN
  const whole = titleHeight + rows.length * ROW_HEIGHT
  const needed = whole <= pageRoom ? whole : titleHeight + 3 * ROW_HEIGHT
  let y = ensureSpace(doc, startY, needed)
  y = addSectionTitle(doc, title, y + SECTION_TITLE_SIZE * PT_TO_MM)
  return addTable(doc, rows, y) + SECTION_GAP
}

/** Add the footer to every page: rule, disclaimer, logo, page number. */
export function addFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages()
  const disclaimer = getPdfDisclaimerText()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    const pageHeight = doc.internal.pageSize.getHeight()
    const bottomBaseline = pageHeight - 10

    addRule(doc, pageHeight - FOOTER_RESERVED_HEIGHT + 5)

    // Disclaimer (RDG/StBerG), wrapped to the content width
    setText(doc, 7, "normal", TEXT_MUTED)
    const disclaimerLines = doc.splitTextToSize(
      disclaimer,
      CONTENT_WIDTH,
    ) as string[]
    doc.text(disclaimerLines, PAGE_MARGIN, pageHeight - 20.5, {
      lineHeightFactor: 1.35,
    })

    addLogo(doc, PAGE_MARGIN, bottomBaseline, 8.5)
    setText(doc, 8, "normal", TEXT_MUTED)
    doc.text(
      i18next.t("calculators:pdf.page", { page: i, total: pageCount }),
      PAGE_MARGIN + CONTENT_WIDTH,
      bottomBaseline,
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
