import { Link } from "@tanstack/react-router"
import { SearchX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

function NotFound() {
  const { t } = useTranslation("errors")
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center p-4 text-center"
      data-testid="not-found"
    >
      <SearchX aria-hidden="true" className="mb-6 h-10 w-10 text-primary" />
      <p className="text-sm font-medium text-ink-3">{t("notFound.code")}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
        {t("notFound.title")}
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        {t("notFound.body")}
      </p>
      <Button className="mt-8" asChild>
        <Link to="/">{t("goHome")}</Link>
      </Button>
    </div>
  )
}

export default NotFound
