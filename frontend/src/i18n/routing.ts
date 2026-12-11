/**
 * Language in public URLs (task #323).
 *
 * German pages live under /de ("/de", "/de/pricing"). The router sees the
 * path without the prefix, so every route works under /de without a second
 * route tree. Links get the prefix back when the app is in German and the
 * page has a German version (localizedPages.json, shared with the prerender
 * and sitemap scripts). App pages are not indexed, so they keep plain URLs.
 *
 * localizedPages.json lists exact paths ("/pricing") and path prefixes
 * ending in "/*" ("/glossary/*" is every page below /glossary, such as
 * /glossary/grundbuch, but not /glossary itself).
 *
 * Everything here is off unless the German language flag is on.
 */

import type { LocationRewrite } from "@tanstack/react-router"

import { FEATURES } from "@/common/constants/features"
import localizedPages from "@/common/constants/localizedPages.json"
import {
  getLocale,
  type Locale,
  localizedPath,
  stripLocalePrefix,
} from "./locales"

const PREFIX_WILDCARD = "/*"
const LOCALIZED_PAGES = new Set<string>(
  localizedPages.filter((page) => !page.endsWith(PREFIX_WILDCARD)),
)
/** "/glossary/*" -> "/glossary/" */
const LOCALIZED_PREFIXES = localizedPages
  .filter((page) => page.endsWith(PREFIX_WILDCARD))
  .map((page) => page.slice(0, -1))

function withoutTrailingSlash(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path
}

/** True when a path without locale prefix is listed in localizedPages.json. */
export function isLocalizedPage(path: string): boolean {
  const page = withoutTrailingSlash(path)
  return (
    LOCALIZED_PAGES.has(page) ||
    LOCALIZED_PREFIXES.some(
      (prefix) => page.startsWith(prefix) && page.length > prefix.length,
    )
  )
}

/** True when the page (any prefix) has a German version at /de. */
export function hasLocalizedVersion(path: string): boolean {
  return FEATURES.germanLanguage && isLocalizedPage(stripLocalePrefix(path))
}

/**
 * The public path of a page in a language: with the /de prefix where a
 * German version exists, else the plain path.
 */
export function publicPath(path: string, locale: Locale): string {
  return hasLocalizedVersion(path)
    ? localizedPath(path, locale)
    : stripLocalePrefix(path)
}

/** Strips /de before routing and adds it back to links. */
export const localeRewrite: LocationRewrite = {
  input: ({ url }) => {
    if (!FEATURES.germanLanguage) return undefined
    const bare = stripLocalePrefix(url.pathname)
    if (bare === url.pathname) return undefined
    url.pathname = bare
    return url
  },
  output: ({ url }) => {
    const next = publicPath(url.pathname, getLocale())
    if (next === url.pathname) return undefined
    url.pathname = next
    return url
  },
}
