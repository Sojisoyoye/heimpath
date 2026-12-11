import { Link } from "@tanstack/react-router"
import { LogIn, Menu, Monitor, Moon, Sun } from "lucide-react"
import { useTranslation } from "react-i18next"

import { inEnglishNotes } from "@/common/constants/translatedContent"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface IProps {
  showLogIn: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Site links: on mobile the header has room for the CTA only. */
const SITE_LINKS = [
  { key: "home", to: "/" },
  { key: "tools", to: "/tools" },
  { key: "guides", to: "/guides" },
  { key: "laws", to: "/laws" },
  { key: "glossary", to: "/glossary" },
  { key: "pricing", to: "/pricing" },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Compact header menu below `sm`, at the far right: the
 * site links, Log in and the theme switch, so the CTA fits a 360px screen. */
function LandingMobileMenu(props: IProps) {
  const { showLogIn } = props
  const { setTheme } = useTheme()
  const { t } = useTranslation("landing")

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="sm:hidden"
          data-testid="landing-mobile-menu"
        >
          <Menu />
          <span className="sr-only">{t("menu.open")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {SITE_LINKS.map((link) => (
          <DropdownMenuItem key={link.to} asChild>
            <Link to={link.to}>{t(`menu.${link.key}`, inEnglishNotes())}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {showLogIn && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/login">
                <LogIn className="mr-2 h-4 w-4" />
                {t("actions.logIn")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun className="mr-2 h-4 w-4" />
          {t("menu.light")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon className="mr-2 h-4 w-4" />
          {t("menu.dark")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Monitor className="mr-2 h-4 w-4" />
          {t("menu.system")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LandingMobileMenu }
