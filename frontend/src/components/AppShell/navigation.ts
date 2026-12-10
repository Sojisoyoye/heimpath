/**
 * App navigation: the five destinations of the top bar and the mobile tab bar
 * (docs/product/in-app-ux-redesign.md §4.5), and the account-menu links for
 * everything else. Items of switched-off features are filtered out here.
 */

import {
  BookOpen,
  Calculator,
  ClipboardCheck,
  Home,
  ListChecks,
  type LucideIcon,
} from "lucide-react"

import { isPathEnabled } from "@/common/constants/features"

/******************************************************************************
                              Types
******************************************************************************/

interface IDestination {
  /**
   * Translation key under shell:nav. "title" is the top-bar label, "short"
   * the shorter mobile tab-bar label.
   */
  key: "properties" | "viewings" | "plan" | "calculators" | "learn"
  path:
    | "/dashboard"
    | "/viewing-checklist"
    | "/journeys"
    | "/calculators"
    | "/learn"
  icon: LucideIcon
  /** Paths that sit under this destination (prefix match) */
  matches: readonly string[]
}

interface IMenuLink {
  /** Translation key under shell:more */
  key: "portfolio" | "documents" | "contractExplainer" | "professionals"
  path: "/portfolio" | "/documents" | "/contract-explainer" | "/professionals"
}

/******************************************************************************
                              Constants
******************************************************************************/

const DESTINATIONS: readonly IDestination[] = [
  {
    key: "properties",
    path: "/dashboard",
    icon: Home,
    matches: ["/dashboard", "/evaluate"],
  },
  {
    key: "viewings",
    path: "/viewing-checklist",
    icon: ClipboardCheck,
    matches: ["/viewing-checklist"],
  },
  {
    key: "plan",
    path: "/journeys",
    icon: ListChecks,
    matches: ["/journeys"],
  },
  {
    key: "calculators",
    path: "/calculators",
    icon: Calculator,
    matches: ["/calculators"],
  },
  {
    key: "learn",
    path: "/learn",
    icon: BookOpen,
    matches: [
      "/learn",
      "/laws",
      "/glossary",
      "/articles",
      "/guides",
      "/mortgage-guide",
      "/bank-account-guide",
      "/search",
    ],
  },
]

/** Former sidebar sections without a top-level slot; flagged ones drop out. */
const MORE_LINKS: readonly IMenuLink[] = [
  { key: "portfolio", path: "/portfolio" },
  { key: "documents", path: "/documents" },
  { key: "contractExplainer", path: "/contract-explainer" },
  { key: "professionals", path: "/professionals" },
]

/******************************************************************************
                              Functions
******************************************************************************/

/** True when `pathname` is `prefix` or below it. */
function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/** The destination the current page belongs to, if any. */
function activeDestination(pathname: string): IDestination | undefined {
  return DESTINATIONS.find((dest) =>
    dest.matches.some((prefix) => isUnder(pathname, prefix)),
  )
}

/**
 * aria-current for a destination: "page" on its own page, "true" on a page
 * below it (e.g. /evaluate under Properties), otherwise none.
 */
function ariaCurrentFor(
  pathname: string,
  dest: IDestination,
): "page" | "true" | undefined {
  if (pathname === dest.path) return "page"
  return activeDestination(pathname)?.path === dest.path ? "true" : undefined
}

/** The tool link the current page belongs to, if any (audit P2-6). */
function activeMoreLink(pathname: string): IMenuLink | undefined {
  return visibleMoreLinks().find((link) => isUnder(pathname, link.path))
}

/** Tool links (top-bar Tools menu, account menu on mobile) whose feature is on. */
function visibleMoreLinks(): IMenuLink[] {
  return MORE_LINKS.filter((link) => isPathEnabled(link.path))
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IDestination, IMenuLink }
export {
  activeDestination,
  activeMoreLink,
  ariaCurrentFor,
  DESTINATIONS,
  visibleMoreLinks,
}
