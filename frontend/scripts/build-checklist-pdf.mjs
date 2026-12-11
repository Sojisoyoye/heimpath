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
const template = readFileSync(resolve(checklistDir, "checklist.html"), "utf8")

// Content strings are trusted, hand-written HTML (<strong>, <span>, &nbsp;).
const tag = (name, inner) => `<${name}>${inner}</${name}>`

const row = (cellTag, cells) =>
  tag("tr", cells.map((cell) => tag(cellTag, cell)).join(""))

function renderTable([head, ...body]) {
  const rows = [row("th", head), ...body.map((cells) => row("td", cells))]
  return tag("table", rows.join("\n"))
}

function renderBox(box) {
  const inner = box.table
    ? [tag("strong", box.heading), renderTable(box.table)].join("\n")
    : box.html
  return ['<div class="box">', inner, "</div>"].join("\n")
}

function renderSection(section) {
  const items = section.items.map((item) => tag("li", item))
  const parts = [tag("h2", section.title), tag("ul", items.join("\n"))]
  if (section.box) parts.push(renderBox(section.box))
  return parts.join("\n")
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
