/**
 * App navigation: the four destinations of the top bar and the mobile tab bar
 * (docs/product/in-app-ux-redesign.md §4.5), and the account-menu links for
 * everything else. Items of switched-off features are filtered out here.
 */

import {
  BookOpen,
  Calculator,
  Home,
  ListChecks,
  type LucideIcon,
} from "lucide-react"

import { isPathEnabled } from "@/common/constants/features"

/******************************************************************************
                              Types
******************************************************************************/

interface IDestination {
  /** Label in the top bar */
  title: string
  /** Shorter label in the mobile tab bar */
  shortTitle: string
  path: "/dashboard" | "/journeys" | "/calculators" | "/learn"
  icon: LucideIcon
  /** Paths that sit under this destination (prefix match) */
  matches: readonly string[]
}

interface IMenuLink {
  title: string
  path:
    | "/viewing-checklist"
    | "/portfolio"
    | "/documents"
    | "/contract-explainer"
    | "/professionals"
}

/******************************************************************************
                              Constants
******************************************************************************/

const DESTINATIONS: readonly IDestination[] = [
  {
    title: "Properties",
    shortTitle: "Properties",
    path: "/dashboard",
    icon: Home,
    matches: ["/dashboard", "/evaluate", "/portfolio", "/viewing-checklist"],
  },
  {
    title: "Buying plan",
    shortTitle: "Plan",
    path: "/journeys",
    icon: ListChecks,
    matches: ["/journeys"],
  },
  {
    title: "Calculators",
    shortTitle: "Calculators",
    path: "/calculators",
    icon: Calculator,
    matches: ["/calculators"],
  },
  {
    title: "Learn",
    shortTitle: "Learn",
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
  { title: "Viewing checklist", path: "/viewing-checklist" },
  { title: "Portfolio", path: "/portfolio" },
  { title: "Documents", path: "/documents" },
  { title: "Contract explainer", path: "/contract-explainer" },
  { title: "Professionals", path: "/professionals" },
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

/** Account-menu links whose feature is switched on. */
function visibleMoreLinks(): IMenuLink[] {
  return MORE_LINKS.filter((link) => isPathEnabled(link.path))
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IDestination, IMenuLink }
export { activeDestination, ariaCurrentFor, DESTINATIONS, visibleMoreLinks }
