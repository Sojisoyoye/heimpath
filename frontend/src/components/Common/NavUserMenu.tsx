/**
 * Account menu behind the avatar: settings, pass and billing, notifications,
 * the sections without a top-level slot, appearance, feedback, admin
 * (superusers only) and log out. Used by the app shell and the landing header.
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { FEATURES } from "@/common/constants/features"
import {
  activeMoreLink,
  visibleMoreLinks,
} from "@/components/AppShell/navigation"
import { LanguageSubmenu } from "@/components/Common/LanguageSubmenu"
import { FeedbackDialog } from "@/components/Feedback/FeedbackDialog"
import { type Theme, useTheme } from "@/components/theme-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import useAuth from "@/hooks/useAuth"
import { useAccountLanguage } from "@/i18n/useLanguage"
import { getInitials } from "@/utils"

/******************************************************************************
                              Constants
******************************************************************************/

const THEMES: ReadonlyArray<{
  value: Theme
  label: "light" | "dark" | "system"
  testId?: string
}> = [
  { value: "light", label: "light", testId: "light-mode" },
  { value: "dark", label: "dark", testId: "dark-mode" },
  { value: "system", label: "system" },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Appearance submenu: light, dark or system. */
function AppearanceSubmenu() {
  const { t } = useTranslation("shell")
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger data-testid="theme-button">
        {t("menu.appearance")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(v) => setTheme(v as Theme)}
        >
          {THEMES.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              data-testid={option.testId}
            >
              {t(`menu.${option.label}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

/** Default component. Avatar button with the account menu. Callers render it
 * only for authenticated users. */
function NavUserMenu() {
  const { t } = useTranslation("shell")
  const { user, logout } = useAuth()
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false)
  // The feedback item unmounts with the menu: return focus to the avatar.
  const triggerRef = useRef<HTMLButtonElement>(null)
  const moreLinks = visibleMoreLinks()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const activeTool = activeMoreLink(pathname)
  useAccountLanguage(user)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={t("menu.label")}
          data-testid="user-menu"
        >
          <Avatar className="size-7 border border-border">
            {user?.avatar_url && (
              <AvatarImage
                src={user.avatar_url}
                alt={user.full_name || "User"}
              />
            )}
            <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
              {getInitials(user?.full_name || user?.email || "User")}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-1">
              {user?.full_name && (
                <p className="text-sm font-medium leading-none">
                  {user.full_name}
                </p>
              )}
              <p className="truncate text-xs leading-none text-muted-foreground">
                {user?.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link to="/settings">{t("menu.settings")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/settings" search={{ tab: "plan" }}>
                {t("menu.billing")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/notifications">{t("menu.notifications")}</Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {moreLinks.length > 0 && (
            // Mobile only: on desktop the tools sit in the top-bar Tools menu.
            <div className="md:hidden">
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {moreLinks.map((link) => (
                  <DropdownMenuItem key={link.path} asChild>
                    <Link
                      to={link.path}
                      aria-current={
                        activeTool?.path === link.path ? "page" : undefined
                      }
                    >
                      {t(`more.${link.key}`)}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </div>
          )}
          <DropdownMenuSeparator />
          <AppearanceSubmenu />
          {FEATURES.germanLanguage && <LanguageSubmenu />}
          <DropdownMenuItem
            data-testid="send-feedback"
            onSelect={() => setIsFeedbackOpen(true)}
          >
            {t("menu.feedback")}
          </DropdownMenuItem>
          {user?.is_superuser && (
            <DropdownMenuItem asChild>
              <Link to="/admin">{t("menu.admin")}</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => logout()}>
            {t("menu.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FeedbackDialog
        open={isFeedbackOpen}
        onOpenChange={setIsFeedbackOpen}
        returnFocusRef={triggerRef}
      />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { NavUserMenu }
