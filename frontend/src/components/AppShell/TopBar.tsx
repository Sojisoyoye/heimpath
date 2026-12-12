/**
 * App top bar. Desktop: wordmark, the five destinations, the Tools menu,
 * search, pass status, the language switch and the account menu. Mobile: a
 * slim bar with the wordmark, search, the language switch and the avatar;
 * the destinations move to the bottom tab bar and the tools to the account
 * menu.
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { ChevronDown, Search } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { LanguageSwitch } from "@/components/Common/LanguageSwitch"
import { Logo } from "@/components/Common/Logo"
import { NavUserMenu } from "@/components/Common/NavUserMenu"
import { GlobalSearchDialog } from "@/components/Search"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import useAuth from "@/hooks/useAuth"
import {
  activeDestination,
  activeMoreLink,
  ariaCurrentFor,
  DESTINATIONS,
  visibleMoreLinks,
} from "./navigation"
import { PassStatus } from "./PassStatus"

/******************************************************************************
                              Constants
******************************************************************************/

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/******************************************************************************
                              Components
******************************************************************************/

/** The five destinations as text links (desktop only). */
function DesktopNav() {
  const { t } = useTranslation("shell")
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const active = activeDestination(pathname)

  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex gap-1">
        {DESTINATIONS.map((dest) => {
          const isActive = active?.path === dest.path
          return (
            <li key={dest.path}>
              <Link
                to={dest.path}
                aria-current={ariaCurrentFor(pathname, dest)}
                className={cn(
                  "block rounded-md px-2.5 py-1.5 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  isActive && "bg-muted text-foreground",
                  FOCUS_RING,
                )}
              >
                {t(`nav.${dest.key}.title`)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Pass tools without a destination of their own (desktop only). */
function ToolsMenu() {
  const { t } = useTranslation("shell")
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const links = visibleMoreLinks()
  const active = activeMoreLink(pathname)
  if (links.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "hidden items-center gap-1 rounded-md px-2.5 py-1.5 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:flex",
          active && "bg-muted text-foreground",
          FOCUS_RING,
        )}
        data-active={active ? "true" : undefined}
        data-testid="tools-menu-trigger"
      >
        {t("tools.label")}
        <ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {links.map((link) => (
          <DropdownMenuItem key={link.path} asChild>
            <Link
              to={link.path}
              aria-current={active?.path === link.path ? "page" : undefined}
            >
              {t(`more.${link.key}`)}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Search button; also opens with Ctrl/Cmd+K (audit P1-17). */
function SearchButton() {
  const { t } = useTranslation("shell")
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("search.label")}
        title={t("search.label")}
        className={cn(
          "flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          FOCUS_RING,
        )}
      >
        <Search className="size-4" aria-hidden />
      </button>
      <GlobalSearchDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Default component. Sticky top bar of the app. */
function TopBar() {
  const { t } = useTranslation("shell")
  const { user } = useAuth()

  return (
    <header
      className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm"
      data-testid="app-top-bar"
    >
      <div className="flex h-[52px] items-center gap-8 px-4 md:h-14 md:gap-4 md:px-6 lg:gap-8 lg:px-8">
        <Link
          to="/dashboard"
          aria-label={t("homeLink")}
          className={cn("rounded-sm", FOCUS_RING)}
        >
          <Logo variant="app" asLink={false} />
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          <DesktopNav />
          <ToolsMenu />
        </div>
        <div className="ml-auto flex items-center gap-3 lg:gap-4">
          <SearchButton />
          <PassStatus user={user} className="hidden lg:inline" />
          <LanguageSwitch />
          <NavUserMenu />
        </div>
      </div>
    </header>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TopBar }
