/**
 * Lead-Gen Banner
 * Non-intrusive in-page CTA shown to anonymous visitors on freemium
 * content pages (articles, glossary, laws) encouraging sign-up.
 */

import { Link } from "@tanstack/react-router"
import { Sparkles } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { isLoggedIn } from "@/hooks/useAuth"

interface IProps {
  message?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Default component. In-line lead-generation banner for anonymous users.
 * Renders nothing for logged-in users. Use on freemium content pages
 * (articles, glossary, laws) to drive sign-ups without blocking reading.
 */
function LeadGenBanner(props: Readonly<IProps>) {
  const { t } = useTranslation()
  const { message = t("leadGen.defaultMessage") } = props

  if (isLoggedIn()) return null

  return (
    <Card
      className="border-dashed"
      role="region"
      aria-label={t("leadGen.regionLabel")}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          {t("leadGen.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3 pt-0 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{message}</p>
        <div className="flex shrink-0 gap-2">
          <Button asChild size="sm">
            <Link to="/signup">{t("leadGen.signUp")}</Link>
          </Button>
          <Button variant="outline" asChild size="sm">
            <Link to="/login">{t("leadGen.logIn")}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LeadGenBanner }
