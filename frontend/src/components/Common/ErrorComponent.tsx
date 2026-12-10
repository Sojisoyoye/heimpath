import { Link } from "@tanstack/react-router"
import { AlertCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

function ErrorComponent() {
  const { t } = useTranslation("errors")
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center p-4 text-center"
      data-testid="error-component"
    >
      <AlertCircle aria-hidden="true" className="mb-6 h-10 w-10 text-primary" />
      <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
        {t("generic.title")}
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">{t("generic.body")}</p>
      <Button className="mt-8" asChild>
        <Link to="/">{t("goHome")}</Link>
      </Button>
    </div>
  )
}

export default ErrorComponent
