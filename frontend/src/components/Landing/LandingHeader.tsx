import { Link } from "@tanstack/react-router"

import { Appearance } from "@/components/Common/Appearance"
import { Logo } from "@/components/Common/Logo"
import { NavUserMenu } from "@/components/Common/NavUserMenu"
import { Button } from "@/components/ui/button"
import { isLoggedIn } from "@/hooks/useAuth"

import { LandingMobileMenu } from "./LandingMobileMenu"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Sticky header for the landing page. */
function LandingHeader() {
  const authenticated = isLoggedIn()

  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
        {/* Below sm: the teal bar alone, and Log In plus the theme switch move
            into a compact menu, so Pricing and the CTA fit a 360px screen. */}
        <div className="hidden sm:block">
          <Logo variant="full" asLink={false} />
        </div>
        <div className="sm:hidden">
          <Logo variant="icon" asLink={false} />
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" asChild className="px-2 sm:px-3">
            <Link to="/pricing">Pricing</Link>
          </Button>
          <div className="hidden sm:block">
            <Appearance />
          </div>
          <LandingMobileMenu showLogIn={!authenticated} />
          {authenticated ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link to="/dashboard">Go to Dashboard</Link>
              </Button>
              <NavUserMenu />
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="hidden sm:inline-flex"
              >
                <Link to="/login">Log in</Link>
              </Button>
              {/* The free evaluation: try before buying (audit §3.4). */}
              {/* Outline: the page's own hero or CTA is the one teal action. */}
              <Button size="sm" variant="outline" asChild>
                <Link to="/tools/roi-calculator">
                  Check a property for free
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LandingHeader }
