// Renders scripts/checklist/checklist.html to the lead-magnet PDF served at
// /downloads/heimpath-expat-buying-checklist-2026.pdf (task #315).
// Run after editing the HTML:  node scripts/build-checklist-pdf.mjs
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

import { chromium } from "@playwright/test"

const scriptDir = dirname(fileURLToPath(import.meta.url))
const source = resolve(scriptDir, "checklist/checklist.html")
const target = resolve(
  scriptDir,
  "../public/downloads/heimpath-expat-buying-checklist-2026.pdf",
)

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : undefined,
)
const page = await browser.newPage()
await page.goto(pathToFileURL(source).href, { waitUntil: "networkidle" })
await page.pdf({ path: target, format: "A4", printBackground: true })
await browser.close()
console.log(`Wrote ${target}`)
