// Pages with a German version under /de (task #323), for the build scripts
// (prerender.mjs, scripts/generate-sitemap.mjs). The list lives in
// src/common/constants/localizedPages.json: exact paths ("/pricing") and
// path prefixes ending in "/*" ("/glossary/*": every page below /glossary).
// Mirrors isLocalizedPage in src/i18n/routing.ts, which the app uses.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadEnv } from "vite"

const PREFIX_WILDCARD = "/*"

/** True when the build has the German version switched on. */
export function germanEnabled(frontendDir) {
  const env = { ...loadEnv("production", frontendDir, "VITE_"), ...process.env }
  return env.VITE_FEATURE_GERMAN_ENABLED === "true"
}

/** The entries of localizedPages.json. */
export function readLocalizedPages(frontendDir) {
  return JSON.parse(
    readFileSync(
      resolve(frontendDir, "src/common/constants/localizedPages.json"),
      "utf-8",
    ),
  )
}

/** The exact paths of the list (no "/*" prefixes). */
export function exactPages(pages) {
  return pages.filter((page) => !page.endsWith(PREFIX_WILDCARD))
}

/** True when `path` (without /de) has a German version. */
export function isLocalizedPage(pages, path) {
  return pages.some((page) => {
    if (!page.endsWith(PREFIX_WILDCARD)) return page === path
    const prefix = page.slice(0, -1)
    return path.startsWith(prefix) && path.length > prefix.length
  })
}

/** "/" -> "/de", "/glossary" -> "/de/glossary". */
export function germanPath(path) {
  return path === "/" ? "/de" : `/de${path}`
}
