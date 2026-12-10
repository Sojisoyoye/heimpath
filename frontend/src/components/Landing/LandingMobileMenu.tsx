import { Link } from "@tanstack/react-router"
import { LogIn, Menu, Monitor, Moon, Sun } from "lucide-react"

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
  { label: "Home", to: "/" },
  { label: "Free tools", to: "/tools" },
  { label: "City guides", to: "/guides" },
  { label: "Laws", to: "/laws" },
  { label: "Glossary", to: "/glossary" },
  { label: "Pricing", to: "/pricing" },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Compact header menu below `sm`, at the far right: the
 * site links, Log in and the theme switch, so the CTA fits a 360px screen. */
function LandingMobileMenu(props: IProps) {
  const { showLogIn } = props
  const { setTheme } = useTheme()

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
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {SITE_LINKS.map((link) => (
          <DropdownMenuItem key={link.to} asChild>
            <Link to={link.to}>{link.label}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {showLogIn && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/login">
                <LogIn className="mr-2 h-4 w-4" />
                Log in
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun className="mr-2 h-4 w-4" />
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon className="mr-2 h-4 w-4" />
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Monitor className="mr-2 h-4 w-4" />
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LandingMobileMenu }
