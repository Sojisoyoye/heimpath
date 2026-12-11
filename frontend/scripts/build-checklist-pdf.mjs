// Renders the lead-magnet checklist PDFs served under /downloads (task #315,
// German version #323). One template, scripts/checklist/checklist.html, and
// one content file per language, scripts/checklist/content.<lang>.json, which
// also names the output file. The backend links the file for the lead's
// language (CHECKLIST_FILES in backend/app/services/lead_service.py).
// Run after editing the template or a content file, then commit the PDFs:
//   node scripts/build-checklist-pdf.mjs        (all languages)
//   node scripts/build-checklist-pdf.mjs de     (one language)
import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { chromium } from "@playwright/test"

const LANGUAGES = ["en", "de"]

const scriptDir = dirname(fileURLToPath(import.meta.url))
const checklistDir = resolve(scriptDir, "checklist")
const downloadsDir = resolve(scriptDir, "../public/downloads")
const fontDir = resolve(scriptDir, "../public/fonts/instrument-sans")
const template = readFileSync(resolve(checklistDir, "checklist.html"), "utf8")

// Instrument Sans, inlined because the page is set from a string (no origin
// to load /fonts from). The static TTFs from build-pdf-fonts.py, not the
// app's variable woff2: Chromium embeds variable fonts as Type 3 glyphs,
// which many PDF viewers render with uneven letter spacing.
const FONT_FACES = [
  ["normal", 400, "InstrumentSans-Regular.ttf"],
  ["normal", 600, "InstrumentSans-SemiBold.ttf"],
  ["italic", 400, "InstrumentSans-Italic.ttf"],
]

function fontFaces() {
  return FONT_FACES.map(([style, weight, file]) => {
    const data = readFileSync(resolve(fontDir, file)).toString("base64")
    return `@font-face {
  font-family: "Instrument Sans"; font-style: ${style}; font-weight: ${weight};
  src: url(data:font/ttf;base64,${data}) format("truetype");
}`
  }).join("\n")
}

// Content strings are trusted, hand-written HTML (<strong>, <span>, &nbsp;).
const tag = (name, inner) => `<${name}>${inner}</${name}>`

const row = (cellTag, cells) =>
  tag("tr", cells.map((cell) => tag(cellTag, cell)).join(""))

function renderTable([head, ...body]) {
  const rows = [row("th", head), ...body.map((cells) => row("td", cells))]
  return tag("table", rows.join("\n"))
}

function renderBox(box) {
  if (box.table) {
    const inner = [tag("strong", box.heading), renderTable(box.table)]
    return ['<div class="box box-table">', ...inner, "</div>"].join("\n")
  }
  return ['<div class="box box-cta">', box.html, "</div>"].join("\n")
}

function renderSection(section) {
  const items = section.items.map((item) => tag("li", item))
  const parts = [tag("h2", section.title), tag("ul", items.join("\n"))]
  if (section.box) parts.push(renderBox(section.box))
  // A section stays on one page (the template avoids breaks inside it).
  return tag("section", parts.join("\n"))
}

function renderChecklist(content) {
  const values = {
    lang: content.lang,
    tagline: content.tagline,
    title: content.title,
    lead: content.lead,
    sections: content.sections.map(renderSection).join("\n\n"),
    footer: content.footer,
  }
  return template.replaceAll(/%(\w+)%/g, (_, key) => values[key])
}

const fontCss = fontFaces()
const requested = process.argv.slice(2)
const languages = requested.length > 0 ? requested : LANGUAGES

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : undefined,
)
const page = await browser.newPage()
for (const language of languages) {
  const content = JSON.parse(
    readFileSync(resolve(checklistDir, `content.${language}.json`), "utf8"),
  )
  const target = resolve(downloadsDir, content.file)
  await page.setContent(renderChecklist(content), { waitUntil: "networkidle" })
  await page.addStyleTag({ content: fontCss })
  await page.evaluate(() => document.fonts.ready)
  // German runs longer than English: a content file may shrink the page
  // slightly (scale < 1) to keep the checklist on two pages.
  await page.pdf({
    path: target,
    format: "A4",
    printBackground: true,
    scale: content.scale ?? 1,
  })
  console.log(`Wrote ${target}`)
}
await browser.close()
